import os
import uuid
import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File,
    Form,
    Query,
    status,
)
from sqlalchemy.orm import Session
from sqlalchemy import or_

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_active_user, verify_case_access
from backend.app.core.security import sanitize_filename, calculate_sha256, validate_safe_path
from backend.app.forensics.metadata import extract_file_metadata, format_file_size
from backend.app.models.user import User
from backend.app.models.case import Case
from backend.app.models.evidence import Evidence
from backend.app.models.event import TimelineEvent
from backend.app.forensics.custody import record_custody_event
from backend.app.api.v1.schemas import (
    EvidenceResponse,
    EvidenceDetailResponse,
    EvidenceVerificationResponse,
    VALID_EVIDENCE_CATEGORIES,
)

router = APIRouter(tags=["Evidence Management & Integrity"])


import json

def _infer_evidence_category(filename: str, default_category: str = "File") -> str:
    ext = Path(filename).suffix.lower()
    fn_lower = filename.lower()
    if ext in [".mem", ".dmp", ".vmem", ".lime"] or "vmem" in fn_lower or "memory" in fn_lower:
        return "Memory Image"
    if ext in [".raw", ".dd", ".img", ".e01", ".001", ".vmdk", ".vhd"]:
        return "Forensic Image"
    if any(k in fn_lower for k in ["cloudtrail", "azure", "gcp", "audit", "cloud"]):
        return "Cloud Log"
    if ext in [".log", ".evtx", ".csv", ".json", ".syslog"]:
        return "System Log"
    if ext in [".pcap", ".cap", ".pcapng"]:
        return "Network Evidence"
    if default_category in VALID_EVIDENCE_CATEGORIES:
        return default_category
    return "File"


async def _process_evidence_upload(
    case: Case,
    file: UploadFile,
    file_type: str,
    notes: Optional[str],
    relative_path: Optional[str],
    db: Session,
    current_user: User,
) -> EvidenceDetailResponse:
    safe_filename = sanitize_filename(file.filename or "unknown_evidence")
    safe_case_num = sanitize_filename(case.case_number)
    upload_dir = settings.resolved_upload_dir().resolve()

    # Generate unique stored filename to prevent collisions while preserving original name
    unique_prefix = uuid.uuid4().hex[:8]
    stored_name = f"{safe_case_num}_{unique_prefix}_{safe_filename}"
    target_path = (upload_dir / stored_name).resolve()

    # Robust canonical path traversal protection check
    try:
        validate_safe_path(target_path, upload_dir)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename or case identifier path structure.",
        )

    sha256_hasher = hashlib.sha256()
    md5_hasher = hashlib.md5()
    total_bytes = 0
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    # Stream write to disk without executing
    try:
        with open(target_path, "wb") as f:
            while chunk := await file.read(65536):
                total_bytes += len(chunk)
                if total_bytes > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds maximum upload size of {settings.MAX_UPLOAD_SIZE_MB} MB",
                    )
                sha256_hasher.update(chunk)
                md5_hasher.update(chunk)
                f.write(chunk)
    except HTTPException:
        if target_path.exists():
            target_path.unlink()
        raise
    except Exception as e:
        if target_path.exists():
            target_path.unlink()
        raise HTTPException(status_code=500, detail=f"Failed to stream evidence file: {str(e)}")

    computed_sha256 = sha256_hasher.hexdigest()
    computed_md5 = md5_hasher.hexdigest()

    # Extract MACB timestamps and filesystem attributes
    metadata, created_dt, modified_dt, accessed_dt = extract_file_metadata(target_path)
    metadata["original_upload_filename"] = file.filename
    metadata["ingestion_method"] = "Folder/Batch Stream" if relative_path else "Direct Evidence Stream"
    if relative_path:
        metadata["relative_path"] = relative_path
    metadata["investigator"] = case.investigator

    # Generate Evidence Number
    evi_count = db.query(Evidence).filter(Evidence.case_id == case.id).count()
    evidence_number = f"EVI-{case.case_number}-{evi_count + 1:03d}"

    # Build Evidence Record with strict OBSERVED classification
    new_evidence = Evidence(
        case_id=case.id,
        evidence_number=evidence_number,
        filename=safe_filename,
        stored_path=str(target_path),
        file_type=file_type,
        mime_type=metadata.get("mime_type", "application/octet-stream"),
        file_size_bytes=total_bytes,
        sha256=computed_sha256,
        md5=computed_md5,
        created_time=created_dt,
        modified_time=modified_dt,
        accessed_time=accessed_dt,
        classification="OBSERVED",
        status="Observed Evidence",
        metadata_json=metadata,
        notes=notes,
    )
    db.add(new_evidence)
    db.flush()  # Flush to obtain new_evidence.id

    # Automatically register initial MACB timeline events
    if modified_dt:
        mod_event = TimelineEvent(
            case_id=case.id,
            evidence_id=new_evidence.id,
            timestamp=modified_dt,
            timestamp_source="Filesystem MACB ($FILE_MODIFY)",
            event_type="File Modified",
            artifact_category=file_type,
            description=f"Observed filesystem modification timestamp for {safe_filename} ({computed_sha256[:8]}...)",
            confidence=1.0,
            classification="OBSERVED",
            event_metadata={"sha256": computed_sha256, "file_size": total_bytes},
        )
        db.add(mod_event)

    if created_dt:
        create_event = TimelineEvent(
            case_id=case.id,
            evidence_id=new_evidence.id,
            timestamp=created_dt,
            timestamp_source="Filesystem MACB ($FILE_CREATE)",
            event_type="File Created",
            artifact_category=file_type,
            description=f"Observed filesystem creation timestamp for {safe_filename}",
            confidence=1.0,
            classification="OBSERVED",
            event_metadata={"sha256": computed_sha256},
        )
        db.add(create_event)

    # Advance case status if currently New
    if case.status == "New":
        case.status = "Evidence Collected"

    db.commit()
    db.refresh(new_evidence)

    # Append to immutable Chain of Custody ledger (FRE 901/902)
    try:
        record_custody_event(
            db=db,
            case_id=case.id,
            action="EVIDENCE_INGESTION",
            performed_by=current_user.full_name or current_user.username,
            evidence_id=new_evidence.id,
            user_id=current_user.id,
            evidence_hash=computed_sha256,
            details=f"Acquisition of '{safe_filename}' ({total_bytes} bytes). SHA-256: {computed_sha256}. Type: {file_type}." + (f" Rel: {relative_path}" if relative_path else ""),
        )
    except Exception:
        pass

    return EvidenceDetailResponse(
        id=new_evidence.id,
        case_id=new_evidence.case_id,
        evidence_number=new_evidence.evidence_number,
        filename=new_evidence.filename,
        file_type=new_evidence.file_type,
        mime_type=new_evidence.mime_type,
        file_size_bytes=new_evidence.file_size_bytes,
        readable_size=format_file_size(new_evidence.file_size_bytes),
        sha256=new_evidence.sha256,
        md5=new_evidence.md5,
        created_time=new_evidence.created_time,
        modified_time=new_evidence.modified_time,
        accessed_time=new_evidence.accessed_time,
        classification=new_evidence.classification,
        status=new_evidence.status,
        notes=new_evidence.notes,
        created_at=new_evidence.created_at,
        case_number=case.case_number,
        case_name=case.name,
        metadata_json=new_evidence.metadata_json,
    )


@router.post(
    "/cases/{case_id}/evidence",
    response_model=EvidenceDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and ingest a single forensic evidence file into a case",
)
async def upload_evidence_to_case(
    case_id: str,
    file: UploadFile = File(..., description="Target forensic evidence file"),
    file_type: str = Form("File", description="Evidence category (File, Memory Image, System Log, etc.)"),
    notes: Optional[str] = Form(None, description="Investigator acquisition notes"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")
    category = _infer_evidence_category(file.filename or "", file_type) if file_type in ["Auto", "File", ""] else file_type
    return await _process_evidence_upload(
        case=case,
        file=file,
        file_type=category,
        notes=notes,
        relative_path=None,
        db=db,
        current_user=current_user,
    )


@router.post(
    "/cases/{case_id}/evidence/batch",
    response_model=List[EvidenceDetailResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Batch upload multiple forensic evidence files or folder tree into a case",
)
async def upload_evidence_batch_to_case(
    case_id: str,
    files: List[UploadFile] = File(..., description="List of forensic evidence files"),
    file_type: str = Form("Auto", description="Default category or Auto"),
    paths_json: Optional[str] = Form(None, description="Optional JSON mapping of relative paths"),
    notes: Optional[str] = Form(None, description="Investigator acquisition notes"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, required_permission="WRITE")

    path_map = {}
    if paths_json:
        try:
            parsed = json.loads(paths_json)
            if isinstance(parsed, dict):
                path_map = parsed
            elif isinstance(parsed, list):
                for idx, p in enumerate(parsed):
                    path_map[str(idx)] = p
        except Exception:
            pass

    results = []
    for idx, f in enumerate(files):
        rel_p = path_map.get(str(idx)) or path_map.get(f.filename) or getattr(f, "filename", None)
        category = _infer_evidence_category(f.filename or "", file_type) if file_type in ["Auto", "File", ""] else file_type
        item = await _process_evidence_upload(
            case=case,
            file=f,
            file_type=category,
            notes=notes,
            relative_path=rel_p,
            db=db,
            current_user=current_user,
        )
        results.append(item)
    return results


@router.get(
    "/evidence",
    response_model=List[EvidenceDetailResponse],
    summary="List all evidence items across cases",
)
def list_evidence(
    case_id: Optional[str] = Query(None, description="Filter by case ID"),
    file_type: Optional[str] = Query(None, description="Filter by category"),
    search: Optional[str] = Query(None, description="Search by filename or hash"),
    db: Session = Depends(get_db),
):
    query = db.query(Evidence)

    if case_id:
        query = query.filter(Evidence.case_id == case_id)
    if file_type and file_type != "All":
        query = query.filter(Evidence.file_type == file_type)
    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Evidence.filename.ilike(search_fmt),
                Evidence.sha256.ilike(search_fmt),
                Evidence.evidence_number.ilike(search_fmt),
            )
        )

    evidence_items = query.order_by(Evidence.created_at.desc()).all()

    result = []
    for e in evidence_items:
        result.append(
            EvidenceDetailResponse(
                id=e.id,
                case_id=e.case_id,
                evidence_number=e.evidence_number,
                filename=e.filename,
                file_type=e.file_type,
                mime_type=e.mime_type,
                file_size_bytes=e.file_size_bytes,
                readable_size=format_file_size(e.file_size_bytes),
                sha256=e.sha256,
                md5=e.md5,
                created_time=e.created_time,
                modified_time=e.modified_time,
                accessed_time=e.accessed_time,
                classification=e.classification,
                status=e.status,
                notes=e.notes,
                created_at=e.created_at,
                case_number=e.case.case_number if e.case else None,
                case_name=e.case.name if e.case else None,
                metadata_json=e.metadata_json,
            )
        )
    return result


@router.get(
    "/cases/{case_id}/evidence",
    response_model=List[EvidenceDetailResponse],
    summary="List evidence items for a specific case",
)
def list_case_evidence(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    verify_case_access(case_id, db, current_user, required_permission="READ")
    return list_evidence(case_id=case_id, file_type=None, search=None, db=db)


@router.get(
    "/evidence/{evidence_id}",
    response_model=EvidenceDetailResponse,
    summary="Get comprehensive evidence details by ID",
)
def get_evidence_detail(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    e = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Evidence not found")

    verify_case_access(e.case_id, db, current_user, required_permission="READ")

    return EvidenceDetailResponse(
        id=e.id,
        case_id=e.case_id,
        evidence_number=e.evidence_number,
        filename=e.filename,
        file_type=e.file_type,
        mime_type=e.mime_type,
        file_size_bytes=e.file_size_bytes,
        readable_size=format_file_size(e.file_size_bytes),
        sha256=e.sha256,
        md5=e.md5,
        created_time=e.created_time,
        modified_time=e.modified_time,
        accessed_time=e.accessed_time,
        classification=e.classification,
        status=e.status,
        notes=e.notes,
        created_at=e.created_at,
        case_number=e.case.case_number if e.case else None,
        case_name=e.case.name if e.case else None,
        metadata_json=e.metadata_json,
    )


@router.post(
    "/evidence/{evidence_id}/verify-hash",
    response_model=EvidenceVerificationResponse,
    summary="Verify cryptographic hash of evidence on disk against recorded SHA-256",
)
def verify_evidence_hash(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    e = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Evidence not found")

    verify_case_access(e.case_id, db, current_user, required_permission="READ")

    file_path = Path(e.stored_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Original evidence file is missing from storage")

    current_hash = calculate_sha256(file_path)
    is_match = (current_hash.lower() == e.sha256.lower())

    status_str = "MATCH" if is_match else "TAMPERED"
    notes_str = (
        "Cryptographic integrity confirmed: On-disk file SHA-256 matches evidence register exactly."
        if is_match
        else "CRITICAL ALERT: On-disk file hash does NOT match registered hash! Potential tampering or corruption detected."
    )

    # Append hash audit to Chain of Custody
    try:
        record_custody_event(
            db=db,
            case_id=e.case_id,
            action="INTEGRITY_VERIFICATION",
            performed_by=current_user.full_name or current_user.username,
            evidence_id=e.id,
            user_id=current_user.id,
            evidence_hash=current_hash,
            details=f"Integrity check: {status_str}. File: {e.filename}. Verified SHA-256: {current_hash}.",
        )
    except Exception:
        pass

    return EvidenceVerificationResponse(
        evidence_id=e.id,
        stored_sha256=e.sha256,
        computed_sha256=current_hash,
        status=status_str,
        verified_at=datetime.now(timezone.utc),
        notes=notes_str,
    )


@router.delete(
    "/evidence/{evidence_id}",
    status_code=status.HTTP_200_OK,
    summary="Remove an evidence item from case database",
)
def delete_evidence(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Remove evidence record from active investigation database.
    Note: Physical file in data/uploads/ is maintained for chain of custody.
    """
    e = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Evidence not found")

    verify_case_access(e.case_id, db, current_user, required_permission="WRITE")

    evi_name = e.filename
    db.delete(e)
    db.commit()

    return {
        "success": True,
        "message": f"Evidence {evi_name} removed from active case register.",
        "evidence_id": evidence_id,
    }
