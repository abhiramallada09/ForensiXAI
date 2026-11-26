import io
import json
import hashlib
from fastapi.testclient import TestClient
from backend.app.main import app


def test_batch_and_folder_evidence_upload():
    with TestClient(app) as client:
        # 1. Create a test investigation case
        case_res = client.post(
            "/api/v1/cases",
            json={
                "name": "Batch Evidence Ingestion Test",
                "description": "Validation of multi-file and directory upload.",
                "investigator": "A. Abhiram",
                "status": "New",
            },
        )
        assert case_res.status_code == 201
        case_id = case_res.json()["id"]

        # 2. Prepare 3 files representing a preserved directory structure
        f1_content = b"EVIDENCE_DATA_LOG_1_2026_APEX_CYBER_FORENSICS\n"
        f2_content = b"EVIDENCE_DATA_RAW_IMAGE_HEADER_BYTES_FORENSIX_AI\n"
        f3_content = b"EVIDENCE_DATA_CONFIG_JSON_AUTH_TOKENS_REPRESENTATION\n"

        f1_sha = hashlib.sha256(f1_content).hexdigest()
        f2_sha = hashlib.sha256(f2_content).hexdigest()
        f3_sha = hashlib.sha256(f3_content).hexdigest()

        files = [
            ("files", ("event_trace.log", io.BytesIO(f1_content), "text/plain")),
            ("files", ("memory_dump.raw", io.BytesIO(f2_content), "application/octet-stream")),
            ("files", ("settings.json", io.BytesIO(f3_content), "application/json")),
        ]

        # Directory preservation path map
        paths_map = {
            "0": "logs/system/event_trace.log",
            "1": "memory/volatile/memory_dump.raw",
            "2": "config/app/settings.json",
        }

        # 3. Submit batch upload request
        batch_res = client.post(
            f"/api/v1/cases/{case_id}/evidence/batch",
            files=files,
            data={
                "file_type": "Auto",
                "paths_json": json.dumps(paths_map),
                "notes": "Acquired via preserved directory acquisition during triage",
            },
        )
        assert batch_res.status_code == 201
        results = batch_res.json()
        assert len(results) == 3

        # Verify items
        log_item = next(r for r in results if r["filename"] == "event_trace.log")
        mem_item = next(r for r in results if r["filename"] == "memory_dump.raw")
        cfg_item = next(r for r in results if r["filename"] == "settings.json")

        assert log_item["sha256"] == f1_sha
        assert log_item["classification"] == "OBSERVED"
        assert log_item["file_type"] in ["System Log", "File"]
        assert log_item["metadata_json"]["relative_path"] == "logs/system/event_trace.log"

        assert mem_item["sha256"] == f2_sha
        assert mem_item["classification"] == "OBSERVED"
        assert mem_item["file_type"] in ["Forensic Image", "Memory Image"]
        assert mem_item["metadata_json"]["relative_path"] == "memory/volatile/memory_dump.raw"

        assert cfg_item["sha256"] == f3_sha
        assert cfg_item["metadata_json"]["relative_path"] == "config/app/settings.json"

        # 4. Verify case status advanced
        case_check = client.get(f"/api/v1/cases/{case_id}")
        assert case_check.status_code == 200
        assert case_check.json()["status"] == "Evidence Collected"
        assert case_check.json()["evidence_count"] >= 3
