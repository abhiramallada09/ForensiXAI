from typing import List, Optional
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_active_user, verify_case_access
from backend.app.models.user import User
from backend.app.models.case import Case
from backend.app.models.evidence import Evidence
from backend.app.models.finding import ForensicFinding
from backend.app.models.suspicion import (
    SuspicionRecord,
    VALID_SUSPICION_TYPES,
    VALID_SUSPICION_SEVERITIES,
    VALID_SUSPICION_STATUSES,
)
from backend.app.forensics.custody import record_custody_event
from backend.app.api.v1.schemas import (
    SuspicionCreate,
    SuspicionUpdate,
    SuspicionResponse,
    SuspicionSummaryResponse,
    SuspicionConvertToFindingRequest,
    ForensicFindingResponse,
)

router = APIRouter(tags=["Analyst Suspicion & Review Queue"])


def _normalize_suspicion_type(st: str) -> str:
    mapping = {
        "TIMESTAMP_MANIPULATION": "Timestamp Inconsistency",
        "TIMESTAMP INCONSISTENCY": "Timestamp Inconsistency",
        "POSSIBLE_FILE_DELETION": "Possible File Deletion",
        "POSSIBLE FILE DELETION": "Possible File Deletion",
        "DELETED_FILE_TRACE": "Possible File Deletion",
        "POSSIBLE_LOG_TAMPERING": "Possible Log Tampering",
        "POSSIBLE LOG TAMPERING": "Possible Log Tampering",
        "ANTI_FORENSIC_INDICATOR": "Possible Log Tampering",
        "UNUSUAL_USER_ACTIVITY": "Unusual User Activity",
        "UNUSUAL USER ACTIVITY": "Unusual User Activity",
        "UNAUTHORIZED_LOGIN": "Unusual User Activity",
        "SUSPICIOUS_CLOUD_ACTIVITY": "Suspicious Cloud Activity",
        "SUSPICIOUS CLOUD ACTIVITY": "Suspicious Cloud Activity",
        "LATERAL_MOVEMENT": "Suspicious Cloud Activity",
        "METADATA_INCONSISTENCY": "Metadata Inconsistency",
        "METADATA INCONSISTENCY": "Metadata Inconsistency",
        "HASH_MISMATCH": "Hash Mismatch",
        "HASH MISMATCH": "Hash Mismatch",
        "MISSING_EXPECTED_EVIDENCE": "Missing Expected Evidence",
        "MISSING EXPECTED EVIDENCE": "Missing Expected Evidence",
        "PROCESS_HOLLOWING": "Other",
        "UNUSUAL_PORT_ACTIVITY": "Other",
        "OTHER": "Other",
    }
    cleaned = st.strip().upper().replace("-", "_")
    if cleaned in mapping:
        return mapping[cleaned]
    for vt in VALID_SUSPICION_TYPES:
        if vt.upper() == cleaned or vt.upper() == st.strip().upper():
            return vt
    return "Other"


def _normalize_status(st: Optional[str]) -> Optional[str]:
    if not st:
        return None
    cleaned = st.strip().upper().replace("_", " ")
    for vs in VALID_SUSPICION_STATUSES:
        if vs.upper() == cleaned:
            return vs
    return None


@router.get(
    "/cases/{case_id}/suspicions",
    response_model=List[SuspicionResponse],
    summary="List all analyst suspicion records for a case",
)
def list_case_suspicions(
    case_id: str,
    status_filter: Optional[str] = Query(None, alias="status"),
    severity_filter: Optional[str] = Query(None, alias="severity"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    verify_case_access(case_id, db, current_user, "READ")
    query = db.query(SuspicionRecord).filter(SuspicionRecord.case_id == case_id)

    norm_status = _normalize_status(status_filter)
    if norm_status:
        query = query.filter(SuspicionRecord.status == norm_status)
    if severity_filter and severity_filter.upper() in VALID_SUSPICION_SEVERITIES:
        query = query.filter(SuspicionRecord.severity == severity_filter.upper())

    return query.order_by(SuspicionRecord.created_at.desc()).all()


@router.get(
    "/suspicions/queue",
    response_model=List[SuspicionResponse],
    summary="Get investigator review queue across active cases",
)
def get_global_review_queue(
    case_id: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    severity_filter: Optional[str] = Query(None, alias="severity"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    query = db.query(SuspicionRecord)
    if case_id:
        verify_case_access(case_id, db, current_user, "READ")
        query = query.filter(SuspicionRecord.case_id == case_id)

    norm_status = _normalize_status(status_filter)
    if norm_status:
        query = query.filter(SuspicionRecord.status == norm_status)

    if severity_filter and severity_filter.upper() in VALID_SUSPICION_SEVERITIES:
        query = query.filter(SuspicionRecord.severity == severity_filter.upper())

    return query.order_by(SuspicionRecord.created_at.desc()).all()


@router.get(
    "/suspicions/summary",
    response_model=SuspicionSummaryResponse,
    summary="Get review queue metrics summary",
)
def get_review_queue_summary(
    case_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    query = db.query(SuspicionRecord)
    if case_id:
        verify_case_access(case_id, db, current_user, "READ")
        query = query.filter(SuspicionRecord.case_id == case_id)

    all_records = query.all()
    needs_review = sum(1 for r in all_records if r.status == "NEEDS REVIEW")
    under_investigation = sum(1 for r in all_records if r.status == "UNDER INVESTIGATION")
    resolved = sum(1 for r in all_records if r.status == "RESOLVED")
    converted = sum(1 for r in all_records if r.status == "CONVERTED TO FINDING")

    return SuspicionSummaryResponse(
        total_suspicions=len(all_records),
        needs_review_count=needs_review,
        under_investigation_count=under_investigation,
        resolved_count=resolved,
        converted_count=converted,
        suspicions=[SuspicionResponse.model_validate(r) for r in all_records[:50]],
    )


@router.post(
    "/cases/{case_id}/suspicions",
    response_model=SuspicionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Flag a new analyst suspicion on evidence or timeline artifact",
)
def create_suspicion(
    case_id: str,
    payload: SuspicionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "WRITE")

    normalized_type = _normalize_suspicion_type(payload.suspicion_type)
    severity_norm = payload.severity.upper() if payload.severity else "MEDIUM"
    if severity_norm not in VALID_SUSPICION_SEVERITIES:
        severity_norm = "MEDIUM"

    if payload.evidence_id:
        evidence = db.query(Evidence).filter(
            Evidence.id == payload.evidence_id,
            Evidence.case_id == case_id,
        ).first()
        if not evidence:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Evidence '{payload.evidence_id}' does not belong to case '{case_id}'.",
            )

    examiner_name = payload.flagged_by or current_user.full_name or current_user.username
    note = payload.analyst_note or payload.description or payload.title

    suspicion = SuspicionRecord(
        case_id=case_id,
        evidence_id=payload.evidence_id,
        created_by_user_id=current_user.id,
        suspicion_type=normalized_type,
        title=payload.title,
        analyst_note=note,
        severity=severity_norm,
        status="NEEDS REVIEW",
        flagged_by=examiner_name,
        related_evidence=payload.related_evidence,
    )
    db.add(suspicion)
    db.commit()
    db.refresh(suspicion)

    # Log in Chain of Custody
    try:
        record_custody_event(
            db=db,
            case_id=case_id,
            action="ANALYST_SUSPICION_FLAGGED",
            performed_by=examiner_name,
            evidence_id=payload.evidence_id,
            user_id=current_user.id,
            details=f"Analyst flagged suspicion: '{payload.title}' ({normalized_type}, Severity: {severity_norm}).",
        )
    except Exception:
        pass

    return SuspicionResponse.model_validate(suspicion)


@router.get(
    "/suspicions/{suspicion_id}",
    response_model=SuspicionResponse,
    summary="Get single suspicion record by ID",
)
def get_suspicion(
    suspicion_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suspicion = db.query(SuspicionRecord).filter(SuspicionRecord.id == suspicion_id).first()
    if not suspicion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suspicion record not found")

    verify_case_access(suspicion.case_id, db, current_user, "READ")
    return SuspicionResponse.model_validate(suspicion)


@router.patch(
    "/suspicions/{suspicion_id}",
    response_model=SuspicionResponse,
    summary="Update analyst note, severity, or review status of a suspicion",
)
def update_suspicion(
    suspicion_id: str,
    payload: SuspicionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suspicion = db.query(SuspicionRecord).filter(SuspicionRecord.id == suspicion_id).first()
    if not suspicion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suspicion record not found")

    verify_case_access(suspicion.case_id, db, current_user, "WRITE")

    if payload.title is not None:
        suspicion.title = payload.title
    if payload.analyst_note is not None:
        suspicion.analyst_note = payload.analyst_note
    elif payload.description is not None:
        suspicion.analyst_note = payload.description
    if payload.suspicion_type is not None:
        suspicion.suspicion_type = payload.suspicion_type
    if payload.severity is not None:
        sev = payload.severity.upper()
        if sev not in VALID_SUSPICION_SEVERITIES:
            raise HTTPException(status_code=400, detail=f"Invalid severity: {payload.severity}")
        suspicion.severity = sev
    if payload.status is not None:
        st = payload.status.upper().replace("_", " ")
        if st not in VALID_SUSPICION_STATUSES:
            raise HTTPException(status_code=400, detail=f"Invalid status: {payload.status}")
        suspicion.status = st
    if payload.related_evidence is not None:
        suspicion.related_evidence = payload.related_evidence

    suspicion.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(suspicion)

    return SuspicionResponse.model_validate(suspicion)


@router.post(
    "/suspicions/{suspicion_id}/convert-to-finding",
    response_model=ForensicFindingResponse,
    summary="Convert a confirmed suspicion into an official courtroom-ready Forensic Finding",
)
def convert_suspicion_to_finding(
    suspicion_id: str,
    request: SuspicionConvertToFindingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suspicion = db.query(SuspicionRecord).filter(SuspicionRecord.id == suspicion_id).first()
    if not suspicion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suspicion record not found")

    case = verify_case_access(suspicion.case_id, db, current_user, "WRITE")
    examiner_name = current_user.full_name or current_user.username

    finding_title = request.finding_title or f"Confirmed Finding: {suspicion.title}"
    severity_map = {"CRITICAL": "Critical", "HIGH": "High", "MEDIUM": "Medium", "LOW": "Low"}
    sev_str = severity_map.get(suspicion.severity, "Medium")

    finding = ForensicFinding(
        case_id=suspicion.case_id,
        title=finding_title,
        finding_type=request.finding_type,
        severity=sev_str,
        confidence=request.confidence,
        classification="SUSPICIOUS",
        reason=f"Investigator confirmed suspicion ({suspicion.suspicion_type}): {suspicion.analyst_note}",
        explanation=f"Validated through deep analysis by {examiner_name}. Evidentiary support established.",
        supporting_artifacts=suspicion.related_evidence or [],
        recommendation=request.recommendation or "Preserve volatile state and submit for formal legal dossier compilation.",
    )
    db.add(finding)
    db.flush()

    # Update suspicion status
    suspicion.status = "CONVERTED TO FINDING"
    suspicion.converted_finding_id = finding.id
    suspicion.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(finding)

    # Log in Chain of Custody
    try:
        record_custody_event(
            db=db,
            case_id=case.id,
            action="SUSPICION_CONVERTED_TO_FINDING",
            performed_by=examiner_name,
            user_id=current_user.id,
            details=f"Suspicion '{suspicion.title}' converted to confirmed Forensic Finding '{finding.title}'. Finding ID: {finding.id}.",
        )
    except Exception:
        pass

    return ForensicFindingResponse(
        id=finding.id,
        case_id=finding.case_id,
        title=finding.title,
        finding_type=finding.finding_type,
        severity=finding.severity,
        confidence=finding.confidence,
        classification=finding.classification,
        reason=finding.reason,
        explanation=finding.explanation,
        supporting_artifacts=finding.supporting_artifacts,
        recommendation=finding.recommendation,
        created_at=finding.created_at,
    )


@router.delete(
    "/suspicions/{suspicion_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a suspicion record",
)
def delete_suspicion(
    suspicion_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    suspicion = db.query(SuspicionRecord).filter(SuspicionRecord.id == suspicion_id).first()
    if not suspicion:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suspicion record not found")

    verify_case_access(suspicion.case_id, db, current_user, "WRITE")
    db.delete(suspicion)
    db.commit()
    return None
