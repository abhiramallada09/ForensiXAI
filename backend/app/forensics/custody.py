from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session

from backend.app.models.chain_of_custody import ChainOfCustodyLog, generate_custody_seal
from backend.app.models.user import User


def format_seal_timestamp(dt: Optional[datetime]) -> str:
    """Standardizes timestamp representation for deterministic HMAC seal verification across databases."""
    if not dt:
        return ""
    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc)
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def record_custody_event(
    db: Session,
    case_id: str,
    action: str,
    performed_by: str,
    evidence_id: Optional[str] = None,
    user_id: Optional[str] = None,
    evidence_hash: Optional[str] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = "127.0.0.1",
) -> ChainOfCustodyLog:
    """
    Appends an immutable cryptographic record to the case's Chain of Custody ledger.
    Meets Federal Rules of Evidence (FRE 901/902) and NIST SP 800-86 standards.
    """
    now = datetime.now(timezone.utc)
    ts_str = format_seal_timestamp(now)
    seal = generate_custody_seal(
        case_id=case_id,
        action=action,
        timestamp_iso=ts_str,
        performed_by=performed_by,
        evidence_hash=evidence_hash or "",
    )

    log_entry = ChainOfCustodyLog(
        case_id=case_id,
        evidence_id=evidence_id,
        user_id=user_id,
        action=action,
        performed_by=performed_by,
        timestamp=now,
        evidence_hash=evidence_hash,
        fre_standard="FRE Rule 902(11) / 902(14) Certified Digital Records",
        ip_address=ip_address,
        details=details,
        tamper_seal_signature=seal,
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry


def verify_custody_chain(case_id: str, db: Session) -> Dict[str, Any]:
    """
    Audits every record in a case's Chain of Custody ledger to verify that
    tamper seals match expected signatures and have not been altered or fabricated.
    """
    logs = db.query(ChainOfCustodyLog).filter(
        ChainOfCustodyLog.case_id == case_id
    ).order_by(ChainOfCustodyLog.timestamp.asc()).all()

    total_records = len(logs)
    verified_count = 0
    anomalous_records = []

    for item in logs:
        ts_str = format_seal_timestamp(item.timestamp)
        expected_seal = generate_custody_seal(
            case_id=item.case_id,
            action=item.action,
            timestamp_iso=ts_str,
            performed_by=item.performed_by,
            evidence_hash=item.evidence_hash or "",
        )
        if item.tamper_seal_signature == expected_seal:
            verified_count += 1
        else:
            anomalous_records.append({
                "id": item.id,
                "action": item.action,
                "timestamp": ts_str,
                "recorded_seal": item.tamper_seal_signature,
                "expected_seal": expected_seal,
            })

    is_valid = (total_records > 0 and len(anomalous_records) == 0) or total_records == 0

    return {
        "case_id": case_id,
        "is_intact": is_valid,
        "total_records": total_records,
        "verified_count": verified_count,
        "anomalous_count": len(anomalous_records),
        "fre_rule": "Federal Rules of Evidence 902(11) & 902(14)",
        "anomalies": anomalous_records,
    }
