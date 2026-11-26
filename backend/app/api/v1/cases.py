from typing import List, Optional
import time
import uuid
import re
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from backend.app.core.database import get_db
from backend.app.core.dependencies import (
    get_current_active_user,
    verify_case_access,
    require_role,
)
from backend.app.models.user import User, UserRole, normalize_role
from backend.app.models.case import Case, CaseMember
from backend.app.models.evidence import Evidence
from backend.app.models.event import TimelineEvent
from backend.app.models.finding import ForensicFinding
from backend.app.models.chain_of_custody import ChainOfCustodyLog
from backend.app.forensics.custody import record_custody_event, verify_custody_chain
from backend.app.api.v1.schemas import (
    CaseCreate,
    CaseUpdate,
    CaseResponse,
    CaseDetailResponse,
    CaseExportResponse,
    CaseMemberAdd,
    CaseMemberResponse,
    CustodyLogResponse,
    CustodyVerificationResponse,
    VALID_CASE_STATUSES,
)

router = APIRouter(prefix="/cases", tags=["Case Management"])


@router.get("", response_model=List[CaseDetailResponse], summary="List all forensic investigation cases")
def list_cases(
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status"),
    search: Optional[str] = Query(None, description="Search by name, case number, or investigator"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Fetch cases ordered by newest first with tenancy isolation.
    - Admins and Lead Investigators view all cases in their organization.
    - Investigators, Analysts, and Viewers only view cases they created or are assigned to.
    """
    query = db.query(Case)
    user_role = normalize_role(current_user.role)

    # Multi-user tenancy filter
    if user_role not in {UserRole.ADMIN, UserRole.LEAD_INVESTIGATOR}:
        assigned_case_ids = db.query(CaseMember.case_id).filter(CaseMember.user_id == current_user.id).subquery()
        query = query.filter(
            or_(
                Case.created_by_user_id == current_user.id,
                Case.id.in_(assigned_case_ids),
                Case.created_by_user_id.is_(None),  # Legacy unassigned compatibility
            )
        )

    if status_filter:
        query = query.filter(Case.status == status_filter)

    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Case.name.ilike(search_fmt),
                Case.case_number.ilike(search_fmt),
                Case.investigator.ilike(search_fmt),
                Case.description.ilike(search_fmt),
            )
        )

    cases = query.order_by(Case.created_at.desc()).all()

    result = []
    for c in cases:
        result.append(
            CaseDetailResponse(
                id=c.id,
                case_number=c.case_number,
                name=c.name,
                description=c.description,
                investigator=c.investigator,
                status=c.status,
                created_at=c.created_at,
                updated_at=c.updated_at,
                evidence_count=len(c.evidence_items) if c.evidence_items else 0,
                timeline_events_count=len(c.timeline_events) if c.timeline_events else 0,
                findings_count=len(c.findings) if c.findings else 0,
            )
        )
    return result


@router.post(
    "/seed-realistic",
    response_model=List[CaseDetailResponse],
    summary="Seed realistic production DFIR incident cases (APT intrusion, LockBit ransomware, Azure persistence)",
)
def seed_realistic_cases_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    from backend.app.forensics.seed_data import seed_realistic_dfir_cases
    cases = seed_realistic_dfir_cases(db)
    return [
        CaseDetailResponse(
            id=c.id,
            case_number=c.case_number,
            name=c.name,
            description=c.description,
            investigator=c.investigator,
            status=c.status,
            created_at=c.created_at,
            updated_at=c.updated_at,
            evidence_count=len(c.evidence_items) if c.evidence_items else 0,
            timeline_events_count=len(c.timeline_events) if c.timeline_events else 0,
            findings_count=len(c.findings) if c.findings else 0,
        )
        for c in cases
    ]


@router.post("", response_model=CaseDetailResponse, status_code=status.HTTP_201_CREATED, summary="Create a new investigation case")
def create_case(
    case_in: CaseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Create a new forensic case with an auto-generated or custom case number.
    Enforces user tenancy and automatically registers the creator as Lead Investigator on the case.
    """
    # Viewers cannot create new cases
    user_role = normalize_role(current_user.role)
    if user_role == UserRole.VIEWER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Accounts with VIEWER role cannot create new investigation cases.",
        )

    if case_in.status not in VALID_CASE_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status '{case_in.status}'. Valid statuses: {VALID_CASE_STATUSES}",
        )

    if case_in.case_number:
        case_num = re.sub(r"[^A-Za-z0-9_\-]", "", case_in.case_number.strip())
        if not case_num:
            case_num = f"CAS-{int(time.time())}-{uuid.uuid4().hex[:4].upper()}"
    else:
        case_num = f"CAS-{int(time.time())}-{uuid.uuid4().hex[:4].upper()}"

    # Check if case_number already exists
    existing = db.query(Case).filter(Case.case_number == case_num).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Case number '{case_num}' already exists.")

    new_case = Case(
        case_number=case_num,
        name=case_in.name,
        description=case_in.description,
        investigator=case_in.investigator or current_user.full_name or current_user.username,
        created_by_user_id=current_user.id,
        organization=current_user.organization or "ForensiX Incident Response",
        priority="Medium",
        status=case_in.status,
    )
    db.add(new_case)
    db.commit()
    db.refresh(new_case)

    # Assign creator as Lead member
    lead_membership = CaseMember(
        case_id=new_case.id,
        user_id=current_user.id,
        case_role="LEAD",
    )
    db.add(lead_membership)
    db.commit()

    # Record Chain of Custody Initialization
    try:
        record_custody_event(
            db=db,
            case_id=new_case.id,
            action="CASE_INITIALIZATION",
            performed_by=current_user.full_name or current_user.username,
            user_id=current_user.id,
            details=f"Forensic case initialized under designation '{new_case.case_number}'. Created by {current_user.username}.",
        )
    except Exception:
        pass

    return CaseDetailResponse(
        id=new_case.id,
        case_number=new_case.case_number,
        name=new_case.name,
        description=new_case.description,
        investigator=new_case.investigator,
        status=new_case.status,
        created_at=new_case.created_at,
        updated_at=new_case.updated_at,
        evidence_count=0,
        timeline_events_count=0,
        findings_count=0,
    )


@router.get("/{case_id}", response_model=CaseDetailResponse, summary="Get case details by ID")
def get_case(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve case details with tenancy authorization check."""
    case = verify_case_access(case_id, db, current_user, required_permission="READ")

    return CaseDetailResponse(
        id=case.id,
        case_number=case.case_number,
        name=case.name,
        description=case.description,
        investigator=case.investigator,
        status=case.status,
        created_at=case.created_at,
        updated_at=case.updated_at,
        evidence_count=len(case.evidence_items) if case.evidence_items else 0,
        timeline_events_count=len(case.timeline_events) if case.timeline_events else 0,
        findings_count=len(case.findings) if case.findings else 0,
    )


@router.patch("/{case_id}", response_model=CaseDetailResponse, summary="Update / rename an existing case")
def update_case(
    case_id: str,
    case_in: CaseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Update case metadata (requires WRITE permission on case)."""
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")

    if case_in.name is not None:
        case.name = case_in.name.strip()
    if case_in.description is not None:
        case.description = case_in.description.strip()
    if case_in.investigator is not None:
        case.investigator = case_in.investigator.strip()
    if case_in.status is not None:
        if case_in.status not in VALID_CASE_STATUSES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status '{case_in.status}'. Valid statuses: {VALID_CASE_STATUSES}",
            )
        case.status = case_in.status

    case.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(case)

    return CaseDetailResponse(
        id=case.id,
        case_number=case.case_number,
        name=case.name,
        description=case.description,
        investigator=case.investigator,
        status=case.status,
        created_at=case.created_at,
        updated_at=case.updated_at,
        evidence_count=len(case.evidence_items) if case.evidence_items else 0,
        timeline_events_count=len(case.timeline_events) if case.timeline_events else 0,
        findings_count=len(case.findings) if case.findings else 0,
    )


@router.post("/{case_id}/archive", response_model=CaseDetailResponse, summary="Archive an investigation case")
def archive_case(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Archive an investigation case (requires WRITE permission)."""
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")

    case.status = "Archived"
    case.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(case)

    return CaseDetailResponse(
        id=case.id,
        case_number=case.case_number,
        name=case.name,
        description=case.description,
        investigator=case.investigator,
        status=case.status,
        created_at=case.created_at,
        updated_at=case.updated_at,
        evidence_count=len(case.evidence_items) if case.evidence_items else 0,
        timeline_events_count=len(case.timeline_events) if case.timeline_events else 0,
        findings_count=len(case.findings) if case.findings else 0,
    )


@router.delete("/{case_id}", status_code=status.HTTP_200_OK, summary="Delete an investigation case")
def delete_case(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Delete a case record and database associations.
    Restricted to case owner, Lead Investigator, or Admin.
    """
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")

    user_role = normalize_role(current_user.role)
    if user_role not in {UserRole.ADMIN, UserRole.LEAD_INVESTIGATOR} and case.created_by_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Only the case creator, Lead Investigator, or Administrator can delete this case.",
        )

    deleted_case_number = case.case_number
    db.delete(case)
    db.commit()

    return {
        "success": True,
        "message": f"Case {deleted_case_number} successfully deleted from active database.",
        "case_id": case_id,
    }


@router.get("/{case_id}/export", response_model=CaseExportResponse, summary="Export case metadata dossier as JSON")
def export_case(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Export complete case dossier with tenancy verification."""
    case = verify_case_access(case_id, db, current_user, required_permission="READ")

    evidence_data = [
        {
            "id": e.id,
            "filename": e.filename,
            "sha256": e.sha256,
            "file_type": e.file_type,
            "file_size_bytes": e.file_size_bytes,
            "classification": e.classification,
            "status": e.status,
            "created_time": e.created_time.isoformat() if e.created_time else None,
            "modified_time": e.modified_time.isoformat() if e.modified_time else None,
            "accessed_time": e.accessed_time.isoformat() if e.accessed_time else None,
        }
        for e in case.evidence_items
    ]

    events_data = [
        {
            "id": ev.id,
            "timestamp": ev.timestamp.isoformat() if ev.timestamp else None,
            "timestamp_source": ev.timestamp_source,
            "event_type": ev.event_type,
            "description": ev.description,
            "confidence": ev.confidence,
            "classification": ev.classification,
        }
        for ev in case.timeline_events
    ]

    findings_data = [
        {
            "id": f.id,
            "title": f.title,
            "finding_type": f.finding_type,
            "classification": f.classification,
            "severity": f.severity,
            "confidence": f.confidence,
            "reason": f.reason,
            "recommendation": f.recommendation,
        }
        for f in case.findings
    ]

    # Record Chain of Custody Dossier Export
    try:
        record_custody_event(
            db=db,
            case_id=case_id,
            action="DOSSIER_EXPORT",
            performed_by=current_user.full_name or current_user.username,
            user_id=current_user.id,
            details=f"Complete case dossier exported (Evidence items: {len(case.evidence_items)}, Findings: {len(case.findings)}).",
        )
    except Exception:
        pass

    return CaseExportResponse(
        case=CaseResponse.model_validate(case),
        evidence=evidence_data,
        timeline_events=events_data,
        findings=findings_data,
        exported_at=datetime.now(timezone.utc),
        format_version="1.0",
    )


# ------------------ Multi-User Case Tenancy & Membership ------------------

@router.post("/{case_id}/members", response_model=CaseMemberResponse, status_code=status.HTTP_201_CREATED, summary="Assign an investigator or analyst to a case")
def assign_case_member(
    case_id: str,
    payload: CaseMemberAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Assigns an investigator to a case. Requires LEAD or ADMIN permissions on the case."""
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")

    # Check if target user exists
    target_user = db.query(User).filter(User.id == payload.user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user to assign not found.")

    # Check existing membership
    existing = db.query(CaseMember).filter(CaseMember.case_id == case_id, CaseMember.user_id == payload.user_id).first()
    if existing:
        existing.case_role = payload.case_role.upper()
        db.commit()
        db.refresh(existing)
        return CaseMemberResponse(
            id=existing.id,
            case_id=existing.case_id,
            user_id=existing.user_id,
            username=target_user.username,
            full_name=target_user.full_name,
            case_role=existing.case_role,
            assigned_at=existing.assigned_at,
        )

    new_member = CaseMember(
        case_id=case_id,
        user_id=payload.user_id,
        case_role=payload.case_role.upper(),
    )
    db.add(new_member)
    db.commit()
    db.refresh(new_member)

    return CaseMemberResponse(
        id=new_member.id,
        case_id=new_member.case_id,
        user_id=new_member.user_id,
        username=target_user.username,
        full_name=target_user.full_name,
        case_role=new_member.case_role,
        assigned_at=new_member.assigned_at,
    )


@router.get("/{case_id}/members", response_model=List[CaseMemberResponse], summary="List all assigned investigators for a case")
def list_case_members(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Lists assigned members of an investigation case."""
    case = verify_case_access(case_id, db, current_user, required_permission="READ")
    members = db.query(CaseMember).filter(CaseMember.case_id == case_id).all()

    return [
        CaseMemberResponse(
            id=m.id,
            case_id=m.case_id,
            user_id=m.user_id,
            username=m.user.username if m.user else "Unknown",
            full_name=m.user.full_name if m.user else None,
            case_role=m.case_role,
            assigned_at=m.assigned_at,
        )
        for m in members
    ]


@router.delete("/{case_id}/members/{user_id}", status_code=status.HTTP_200_OK, summary="Remove an investigator assignment from a case")
def remove_case_member(
    case_id: str,
    user_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Removes an investigator assignment from a case."""
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")
    member = db.query(CaseMember).filter(CaseMember.case_id == case_id, CaseMember.user_id == user_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Case member assignment not found.")

    db.delete(member)
    db.commit()
    return {"success": True, "message": "Investigator removed from case assignment."}


# ------------------ Chain of Custody & FRE 901/902 Audit ------------------

@router.get("/{case_id}/custody", response_model=List[CustodyLogResponse], summary="Retrieve complete Chain of Custody audit ledger")
def get_case_custody_logs(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Retrieves chronological, cryptographically sealed Chain of Custody records
    for court admissibility under Federal Rules of Evidence (FRE 901/902).
    """
    case = verify_case_access(case_id, db, current_user, required_permission="READ")
    logs = db.query(ChainOfCustodyLog).filter(
        ChainOfCustodyLog.case_id == case_id
    ).order_by(ChainOfCustodyLog.timestamp.desc()).all()

    return [CustodyLogResponse.model_validate(log) for log in logs]


@router.post("/{case_id}/custody/verify", response_model=CustodyVerificationResponse, summary="Cryptographically verify Chain of Custody tamper seals")
def verify_case_custody_chain(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Audits every record in the case's Chain of Custody ledger, recomputing HMAC-SHA256
    digital tamper seals to confirm zero unauthorized alterations.
    """
    case = verify_case_access(case_id, db, current_user, required_permission="READ")
    verification_result = verify_custody_chain(case_id, db)
    return CustodyVerificationResponse(**verification_result)

