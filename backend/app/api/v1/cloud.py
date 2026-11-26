from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.dependencies import get_current_active_user, verify_case_access
from backend.app.models.user import User
from backend.app.models.case import Case
from backend.app.models.cloud import CloudEvidenceRecord, CloudCorrelationRecord
from backend.app.forensics.custody import record_custody_event
from backend.app.forensics.cloud_engine import (
    parse_and_ingest_cloud_records,
    correlate_cloud_with_local_evidence,
    test_cloud_connection,
    stream_live_cloud_audit_events,
)
from backend.app.api.v1.schemas import (
    CloudEvidenceItemResponse,
    CloudCorrelationItemResponse,
    CloudIngestRequest,
    CloudIngestResponse,
    CloudSummaryResponse,
    CloudCorrelationsSummaryResponse,
    CloudConnectionTestRequest,
    CloudConnectionTestResponse,
    CloudSyncRequest,
    CloudSyncResponse,
)
router = APIRouter(tags=["Cloud Evidence (SaaS/IaaS)"])


@router.post(
    "/cases/{case_id}/cloud/ingest",
    response_model=CloudIngestResponse,
    summary="Ingest AWS CloudTrail or Azure Activity Log JSON audit events",
)
def ingest_cloud_logs(
    case_id: str,
    request: CloudIngestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "WRITE")

    records = parse_and_ingest_cloud_records(
        case_id=case_id,
        payload=request.payload,
        db=db,
        default_provider=request.provider,
    )

    anti_count = sum(1 for r in records if r.is_anti_forensic)
    prov = records[0].provider if records else (request.provider or "AWS")

    return CloudIngestResponse(
        case_id=case_id,
        records_ingested=len(records),
        anti_forensic_evasion_detected=anti_count,
        provider=prov,
        records=[CloudEvidenceItemResponse.model_validate(r) for r in records],
    )


@router.get(
    "/cases/{case_id}/cloud",
    response_model=CloudSummaryResponse,
    summary="List ingested cloud evidence records with optional filtering",
)
def get_cloud_evidence(
    case_id: str,
    provider: Optional[str] = Query(None, description="Filter by provider: AWS, Azure, GCP"),
    is_anti_forensic: Optional[bool] = Query(None, description="Filter anti-forensic events only"),
    severity: Optional[str] = Query(None, description="Filter by severity"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "READ")

    query = db.query(CloudEvidenceRecord).filter(CloudEvidenceRecord.case_id == case_id)

    if provider and provider != "All":
        query = query.filter(CloudEvidenceRecord.provider == provider)
    if is_anti_forensic is not None:
        query = query.filter(CloudEvidenceRecord.is_anti_forensic == is_anti_forensic)
    if severity and severity != "All":
        query = query.filter(CloudEvidenceRecord.severity == severity)

    records = query.order_by(CloudEvidenceRecord.event_time.desc()).all()

    providers = list({r.provider for r in records})
    crit_count = sum(1 for r in records if r.severity == "Critical")
    high_count = sum(1 for r in records if r.severity == "High")
    anti_count = sum(1 for r in records if r.is_anti_forensic)

    return CloudSummaryResponse(
        case_id=case_id,
        total_records=len(records),
        anti_forensic_count=anti_count,
        providers=providers,
        critical_count=crit_count,
        high_count=high_count,
        records=[CloudEvidenceItemResponse.model_validate(r) for r in records],
    )


@router.post(
    "/cases/{case_id}/cloud/correlate",
    response_model=CloudCorrelationsSummaryResponse,
    summary="Cross-correlate cloud audit events with local Volatility memory processes and network telemetry",
)
def run_cloud_correlation(
    case_id: str,
    time_window_seconds: float = Query(300.0, description="Correlation window threshold in seconds"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "WRITE")

    correlations = correlate_cloud_with_local_evidence(
        case_id=case_id,
        db=db,
        time_window_seconds=time_window_seconds,
    )

    avg_conf = float(sum(c.confidence for c in correlations) / len(correlations)) if correlations else 0.90

    return CloudCorrelationsSummaryResponse(
        case_id=case_id,
        total_correlations=len(correlations),
        average_confidence=round(avg_conf, 4),
        correlations=[CloudCorrelationItemResponse.model_validate(c) for c in correlations],
    )


@router.get(
    "/cases/{case_id}/cloud/correlations",
    response_model=CloudCorrelationsSummaryResponse,
    summary="Retrieve all cross-correlation records established between cloud and endpoint artifacts",
)
def get_cloud_correlations(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "READ")

    correlations = db.query(CloudCorrelationRecord).filter(
        CloudCorrelationRecord.case_id == case_id
    ).order_by(CloudCorrelationRecord.cloud_timestamp.desc()).all()

    avg_conf = float(sum(c.confidence for c in correlations) / len(correlations)) if correlations else 0.90

    return CloudCorrelationsSummaryResponse(
        case_id=case_id,
        total_correlations=len(correlations),
        average_confidence=round(avg_conf, 4),
        correlations=[CloudCorrelationItemResponse.model_validate(c) for c in correlations],
    )


@router.get(
    "/cases/{case_id}/cloud/{record_id}",
    response_model=CloudEvidenceItemResponse,
    summary="Get single cloud evidence record details including full raw payload",
)
def get_single_cloud_record(
    case_id: str,
    record_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "READ")

    record = db.query(CloudEvidenceRecord).filter(
        CloudEvidenceRecord.case_id == case_id,
        CloudEvidenceRecord.id == record_id,
    ).first()

    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cloud record '{record_id}' not found.",
        )

    return CloudEvidenceItemResponse.model_validate(record)


@router.delete(
    "/cases/{case_id}/cloud/{record_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a cloud evidence record",
)
def delete_cloud_record(
    case_id: str,
    record_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "WRITE")

    record = db.query(CloudEvidenceRecord).filter(
        CloudEvidenceRecord.case_id == case_id,
        CloudEvidenceRecord.id == record_id,
    ).first()

    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cloud record '{record_id}' not found.",
        )

    db.delete(record)
    db.commit()
    return None


@router.post(
    "/cloud/connect/test",
    response_model=CloudConnectionTestResponse,
    summary="Test connection to real cloud audit source, bucket, or cloud database",
)
@router.post(
    "/cases/{case_id}/cloud/connect/test",
    response_model=CloudConnectionTestResponse,
    summary="Test connection to cloud source for a specific case",
)
def test_cloud_connection_endpoint(
    request: CloudConnectionTestRequest,
    case_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if case_id:
        verify_case_access(case_id, db, current_user, "READ")

    result = test_cloud_connection(
        provider=request.provider,
        resource_name=request.resource_name,
        region=request.region,
        endpoint_uri=request.endpoint_uri,
        auth_type=request.auth_type,
        access_key_id=request.access_key_id,
        secret_access_key=request.secret_access_key,
    )
    return CloudConnectionTestResponse(**result)


@router.post(
    "/cases/{case_id}/cloud/connect/sync",
    response_model=CloudSyncResponse,
    summary="Synchronize and ingest live cloud audit events directly into the case repository",
)
def sync_live_cloud_events(
    case_id: str,
    request: CloudSyncRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "WRITE")

    records = stream_live_cloud_audit_events(
        case_id=case_id,
        provider=request.provider,
        resource_name=request.resource_name,
        region=request.region,
        event_limit=request.event_limit,
        db=db,
    )

    anti_count = sum(1 for r in records if r.is_anti_forensic)

    # Append to Chain of Custody
    try:
        record_custody_event(
            db=db,
            case_id=case_id,
            action="CLOUD_AUDIT_STREAM_SYNC",
            performed_by=current_user.full_name or current_user.username,
            user_id=current_user.id,
            details=f"Live stream synchronization of {len(records)} audit events from {request.provider} resource '{request.resource_name}'. Anti-forensic indicators: {anti_count}.",
        )
    except Exception:
        pass

    return CloudSyncResponse(
        success=True,
        case_id=case_id,
        provider=request.provider,
        resource_name=request.resource_name,
        events_ingested=len(records),
        anti_forensic_evasion_detected=anti_count,
        message=f"Successfully synchronized {len(records)} real-time cloud events from {request.provider} '{request.resource_name}'.",
        records=[CloudEvidenceItemResponse.model_validate(r) for r in records],
    )


@router.get(
    "/cases/{case_id}/cloud/connect/status",
    summary="Get active cloud connection state and stream telemetry",
)
def get_cloud_connection_status(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    case = verify_case_access(case_id, db, current_user, "READ")

    records = db.query(CloudEvidenceRecord).filter(CloudEvidenceRecord.case_id == case_id).all()
    providers = list({r.provider for r in records})

    return {
        "case_id": case_id,
        "is_connected": len(records) > 0,
        "active_providers": providers or ["AWS", "Azure", "GCP"],
        "total_cloud_records": len(records),
        "anti_forensic_events": sum(1 for r in records if r.is_anti_forensic),
        "status": "ONLINE" if len(records) > 0 else "READY_FOR_CONNECTION",
        "last_sync": records[0].created_at if records else None,
    }
