import pytest
from fastapi.testclient import TestClient
from backend.app.main import app


def test_suspicion_lifecycle_and_review_queue():
    with TestClient(app) as client:
        # 1. Create a parent case
        case_res = client.post(
            "/api/v1/cases",
            json={
                "name": "Review Queue Test Case",
                "description": "Validation of Suspicion flag and conversion to finding.",
                "investigator": "A. Abhiram",
                "status": "New",
            },
        )
        assert case_res.status_code == 201
        case_id = case_res.json()["id"]

        # 2. Add an item to the Review Queue (flag as suspicious)
        suspicion_res = client.post(
            f"/api/v1/cases/{case_id}/suspicions",
            json={
                "title": "Discrepancy in NTUSER.DAT modify timestamp",
                "suspicion_type": "TIMESTAMP_MANIPULATION",
                "severity": "HIGH",
                "description": "$STANDARD_INFORMATION timestamp is 3 hours earlier than $FILE_NAME timestamp.",
                "flagged_by": "A. Abhiram",
            },
        )
        assert suspicion_res.status_code == 201
        suspicion = suspicion_res.json()
        assert suspicion["suspicion_id"].startswith("SUS-")
        assert suspicion["status"] in ["NEEDS REVIEW", "NEEDS_REVIEW"]
        assert suspicion["severity"] == "HIGH"
        suspicion_id = suspicion["id"]

        # 3. Query the Review Queue endpoint
        queue_res = client.get("/api/v1/suspicions/queue?status=NEEDS_REVIEW")
        assert queue_res.status_code == 200
        queue_items = queue_res.json()
        assert any(item["id"] == suspicion_id for item in queue_items)

        # 4. Update Suspicion to UNDER_INVESTIGATION
        patch_res = client.patch(
            f"/api/v1/suspicions/{suspicion_id}",
            json={
                "status": "UNDER_INVESTIGATION",
                "description": "Updated rationale with corroborated memory analysis evidence.",
            },
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] in ["UNDER INVESTIGATION", "UNDER_INVESTIGATION"]

        # 5. Convert Suspicion to Official Finding
        convert_res = client.post(
            f"/api/v1/suspicions/{suspicion_id}/convert-to-finding",
            json={"resolution_notes": "Corroborated by Volatility 3 pslist and timestomp detection heuristic."},
        )
        assert convert_res.status_code == 200
        convert_data = convert_res.json()
        finding_id = convert_data["id"]
        assert finding_id is not None

        # Verify suspicion record status updated
        get_susp = client.get(f"/api/v1/suspicions/{suspicion_id}")
        assert get_susp.status_code == 200
        assert get_susp.json()["status"] == "CONVERTED TO FINDING"
        assert get_susp.json()["converted_finding_id"] == finding_id

        # 6. Verify Finding was created in forensic_findings table
        finding_res = client.get(f"/api/v1/cases/{case_id}/findings")
        assert finding_res.status_code == 200
        findings = finding_res.json()
        assert any(f["id"] == finding_id for f in findings)

        # 7. Delete Suspicion Record
        del_res = client.delete(f"/api/v1/suspicions/{suspicion_id}")
        assert del_res.status_code in [200, 204]

        # 8. Verify 404 after deletion
        get_deleted = client.get(f"/api/v1/suspicions/{suspicion_id}")
        assert get_deleted.status_code == 404
