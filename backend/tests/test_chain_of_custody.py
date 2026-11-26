import uuid
from datetime import datetime, timezone
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.database import SessionLocal
from backend.app.models.case import Case
from backend.app.models.chain_of_custody import ChainOfCustodyLog
from backend.app.forensics.custody import (
    record_custody_event,
    verify_custody_chain,
    format_seal_timestamp,
)

client = TestClient(app)


def test_chain_of_custody_lifecycle_and_tamper_seal():
    """
    Validates Federal Rules of Evidence (FRE 901/902) Chain of Custody ledger:
    1. Appends cryptographic audit records with HMAC-SHA256 tamper seals.
    2. Verifies audit integrity passes when records are unaltered.
    3. Confirms cryptographic verification detects manual tampering.
    """
    db = SessionLocal()
    try:
        case_num = f"CASE-CUSTODY-{uuid.uuid4().hex[:6]}"
        case = Case(
            case_number=case_num,
            name="Chain of Custody Validation Case",
            investigator="A. Abhiram",
            status="Analyzing",
        )
        db.add(case)
        db.commit()

        # 1. Record baseline custody actions
        log1 = record_custody_event(
            db=db,
            case_id=case.id,
            action="CASE_INITIALIZATION",
            performed_by="A. Abhiram",
            details="FRE Rule 902 compliant forensic case initialized.",
        )
        assert log1.id is not None
        assert len(log1.tamper_seal_signature) == 64

        log2 = record_custody_event(
            db=db,
            case_id=case.id,
            action="EVIDENCE_INGESTION",
            performed_by="A. Abhiram",
            evidence_hash="a" * 64,
            details="Physical RAM dump ingested into evidence vault.",
        )
        assert log2.evidence_hash == "a" * 64

        # 2. Verify audit chain passes when intact
        audit_res = verify_custody_chain(case.id, db)
        assert audit_res["is_intact"] is True
        assert audit_res["total_records"] == 2
        assert audit_res["verified_count"] == 2
        assert audit_res["anomalous_count"] == 0

        # 3. Simulate unauthorized alteration (tampering with evidence_hash)
        log2.evidence_hash = "b" * 64  # Modified outside tamper seal calculation
        db.commit()

        tampered_audit = verify_custody_chain(case.id, db)
        assert tampered_audit["is_intact"] is False
        assert tampered_audit["anomalous_count"] == 1
        assert tampered_audit["anomalies"][0]["id"] == log2.id
    finally:
        db.close()


def test_chain_of_custody_rest_api():
    """Verify REST endpoints for retrieving and cryptographically verifying Chain of Custody."""
    case_res = client.post("/api/v1/cases/", json={
        "name": "Custody REST API Test Case",
        "investigator": "A. Abhiram",
        "description": "Validation of Chain of Custody ledger endpoints",
    })
    assert case_res.status_code == 201
    case_id = case_res.json()["id"]

    # 1. GET /api/v1/cases/{case_id}/custody
    # Should contain at least CASE_INITIALIZATION automatically logged on creation
    list_res = client.get(f"/api/v1/cases/{case_id}/custody")
    assert list_res.status_code == 200
    logs = list_res.json()
    assert len(logs) >= 1
    init_log = logs[0]
    assert init_log["action"] == "CASE_INITIALIZATION"
    assert len(init_log["tamper_seal_signature"]) == 64
    assert "FRE Rule" in init_log["fre_standard"]

    # 2. POST /api/v1/cases/{case_id}/custody/verify
    verify_res = client.post(f"/api/v1/cases/{case_id}/custody/verify")
    assert verify_res.status_code == 200
    res_data = verify_res.json()
    assert res_data["is_intact"] is True
    assert res_data["total_records"] >= 1
    assert res_data["anomalous_count"] == 0
    assert "902" in res_data["fre_rule"]
