# ForensiX AI — Production Upgrade & Architectural Audit

**Official Academic Research Title:**  
`Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery`

**Document Version:** 1.0.0  
**Date:** November 17, 2026  
**Auditor Roles:** Senior Digital Forensics Specialist, Lead AI/ML Engineer, Senior Cybersecurity Engineer  
**Baseline Test Status:** 41 of 41 Tests Passing (`pytest-9.2.0`, Python 3.14.4)  
**Frontend Compilation:** Clean Production Build (`vite v5.4.21`, 0 TypeScript Errors)  

---

## 1. Current Architecture Overview

ForensiX AI currently operates on a decoupled client-server architecture:
- **Frontend:** React 18, Vite 5, TypeScript, Tailwind CSS, Lucide Icons, and TanStack React Query. It contains 17 specialized forensic views with a cyber forensics UI styling.
- **Backend API:** FastAPI (v0.162.7) providing REST endpoints organized under `backend/app/api/v1/`.
- **Core Processing Engines:**
  - `volatility_engine.py`: Memory image parsing via Volatility 3 CLI (`pslist`, `netscan`, `malfind`, `handles`, `cmdline`).
  - `deleted_analysis.py`: Residual deleted file reconstruction via handle carving, unallocated references, and magic byte signatures.
  - `timestamp_reconstruction.py`: Multi-source timestamp window calculation $[T_{\text{start}}, T_{\text{end}}]$.
  - `anti_forensics.py`: Detection of timestomping, audit log wiping (Event 1102), and secure deletion.
  - `cloud_engine.py`: AWS CloudTrail and Azure Activity Log offline JSON parser and cross-correlation engine.
  - `pdf_generator.py`: Formal forensic PDF report compiler using ReportLab.
- **Machine Learning & Deep Learning:**
  - `ForensiXDeepNet`: 22,436-parameter multi-task PyTorch residual network.
  - Classical baselines: Random Forest, Logistic Regression, and Isolation Forest.

---

## 2. Current Database Review

- **Database Engine:** SQLite (`database.db` for runtime; `data/test_forensix.db` for isolated test sessions).
- **ORM:** SQLAlchemy 2.0.38 declarative Base in `backend/app/core/database.py`.
- **Existing Entities (11 Models):**
  1. `User` (`users`): Basic authentication attributes (`id`, `email`, `username`, `hashed_password`, `full_name`, `role`, `is_active`, `created_at`, `updated_at`).
  2. `Case` (`cases`): Case tracking (`case_number`, `name`, `description`, `investigator`, `status`, timestamps).
  3. `Evidence` (`evidence`): Cryptographic SHA-256 and MD5 hashes, storage paths, file size, timestamps, classification.
  4. `TimelineEvent` (`timeline_events`): Chronological unified event model.
  5. `ForensicFinding` (`forensic_findings`): Provenance-linked investigative findings.
  6. `MemoryAnalysisRecord` (`memory_analysis_records`): Volatility tool outputs and extracted process/network tables.
  7. `DeletedFileRecord` (`deleted_file_records`): Probable deleted artifact records.
  8. `TimestampReconstructionRecord` (`timestamp_reconstructions`): Bounding window evaluations.
  9. `AntiForensicIndicatorRecord` (`anti_forensic_indicators`): Detected tampering and timestomping indicators.
  10. `CloudEvidenceRecord` (`cloud_evidence`): AWS CloudTrail and Azure Activity Log records.
  11. `CloudCorrelationRecord` (`cloud_correlations`): Temporal and network correlations between endpoint artifacts and cloud events.
- **Database Architecture Gaps:**
  - No database migration engine (e.g. Alembic); schema creation relies on `Base.metadata.create_all(bind=engine)`.
  - Missing tenancy mapping (`CaseMember` / case assignment).
  - Missing immutable `ChainOfCustodyRecord` table.
  - Missing `CloudConnection` table for managing AWS/Azure/GCP connectors.
  - Missing `AlertRecord` and `AuditLogRecord` tables.
  - Missing `DatasetRegistryRecord` for academic benchmark provenance.

---

## 3. Current Authentication Review

- **Implementation:** `backend/app/api/v1/auth.py` and `backend/app/core/security.py`.
- **Password Security:** PBKDF2 with SHA-256, unique 16-byte random salt, and 100,000 iterations. Verification uses `secrets.compare_digest()` for constant-time comparison.
- **Tokens:** Signed JWT tokens using PyJWT with HS256 algorithm and 7-day expiration.
- **Current Endpoints:**
  - `POST /api/v1/auth/signup`: Registers user accounts.
  - `POST /api/v1/auth/login`: Authenticates username or email with password.
  - `GET /api/v1/auth/me`: Returns current user profile.
  - `GET /api/v1/auth/users`: Lists registered accounts.
- **Gaps:**
  - No password change endpoint (`POST /auth/change-password`).
  - No token revocation or session invalidation on logout.
  - No account lockout or tracking of failed login attempts.
  - No password strength validation.

---

## 4. Current Authorization (RBAC & Tenancy) Review

- **Critical Vulnerability Identified:**
  - The backend currently lacks server-side Role-Based Access Control (RBAC) and case tenancy checks.
  - `ProtectedRoute` in `frontend/src/App.tsx` ensures only that a valid token exists, but all API endpoints (`/cases`, `/evidence`, `/memory`, `/reports`) execute without checking:
    1. Does the authenticated user possess the necessary role (`ADMIN`, `LEAD_INVESTIGATOR`, `INVESTIGATOR`, `ANALYST`, `VIEWER`)?
    2. Does the authenticated user own or have assigned access to the requested `case_id`?
  - Any authenticated user could manipulate the `case_id` parameter to read or alter another investigator's case evidence (Insecure Direct Object Reference / IDOR).

---

## 5. Current Evidence Handling & Provenance Workflow

- **Integrity Strengths:**
  - Uploaded files are stored in `data/uploads/` with generated collision-resistant names (`{case_number}_{uuid}_{filename}`).
  - SHA-256 and MD5 cryptographic hashes are calculated on chunk streams.
  - Paths are validated using `validate_safe_path()` to prevent path traversal.
  - Original evidence files are never executed.
- **Gaps:**
  - Forensic provenance is inferred rather than explicitly logged in an append-only chain-of-custody table.
  - Lacks automated recording of which analyst, tool, or version modified analysis states.

---

## 6. Current Cloud Evidence Support

- **Supported Evidence:**
  - AWS CloudTrail JSON exports (`{"Records": [...]}`).
  - Azure Activity Log JSON exports (`{"value": [...]}`).
  - Detection of anti-forensic cloud operations (`StopLogging`, `DeleteTrail`, `DeleteBucket`, `diagnosticsettings/delete`).
- **Gaps:**
  - No Google Cloud Platform (GCP) Audit Log normalization.
  - No AWS S3, Azure Blob, or Google Cloud Storage object version/activity parsing.
  - No live provider connectors (polling or streaming); ingestion is strictly via static JSON uploads.
  - No encrypted credential management for cloud connections.
  - No deterministic event deduplication using provider event IDs.

---

## 7. Current Synthetic Data Paths in Codebase

- **Controlled Demo Mode:**
  - `backend/app/evaluation/demo_loader.py`: Correctly loads synthetic scenario `DEMO-NIMBUS-2026`.
- **Critical Research Integrity Gaps in Investigation Mode:**
  1. `volatility_engine.py` (lines 108–220): When Volatility 3 CLI does not run or when non-raw images are provided, it silently generates hardcoded processes (`powershell.exe`, `rundll32.exe`) in active investigation cases.
  2. `timestamp_reconstruction.py` (lines 33–90): When `not events`, it injects 5 synthetic baseline events into the case timeline.
- **Remediation Requirement:**
  - Strictly isolate synthetic data to `Demo Mode`.
  - In `Investigation Mode`, if zero events exist or if Volatility fails, report an empty result or diagnostic error. Never fabricate forensic artifacts.

---

## 8. Current AI / Machine Learning Implementation

- **Architecture:** PyTorch `ForensiXDeepNet` (residual skip connections, LayerNorm, multi-task output heads for deleted files, timestamp manipulation, and malware detection).
- **Baselines:** Random Forest, Isolation Forest, Logistic Regression.
- **Explainability:** Feature importance attribution weights extracted per prediction.
- **Dataset Origin:** Evaluated against synthetic parametric distribution (`generate_deep_forensic_dataset`).
- **Gaps:**
  - Missing formal Dataset Registry documenting dataset provenance and ground truth.
  - No optional Gemini explanation layer.

---

## 9. Current Settings & UI Customization

- **Current State:** `SettingsPage.tsx` is a 67-line diagnostic stub.
- **Missing Capabilities:**
  - Lacks tabs for Profile, Security, Appearance, Notifications, Cloud Connections, Storage Connections, Forensics, AI Models, Reports, Audit Logs, System, and About.
  - Theme is hardcoded to dark navy; lacks Light, High Contrast, and Accent color selection.
  - No user customization persistence.

---

## 10. Current Security Weaknesses & Gaps

1. **Insecure Direct Object Reference (IDOR):** Any authenticated user can view or alter any case or evidence item.
2. **Missing Server-Side RBAC:** Endpoints do not check user roles.
3. **Missing Session & Logout Invalidation:** JWT tokens remain valid until expiration even after logout.
4. **Missing Password Change / Reset:** No endpoint exists to change passwords.
5. **Missing Cloud Credential Encryption:** Cloud secrets would be stored in plaintext if not encrypted.
6. **Missing Rate Limiting:** Authentication routes are vulnerable to brute-force attacks.

---

## 11. Required Database Changes

1. **User Extensions:**
   - Add fields: `profile_photo`, `organization`, `last_login`, `failed_login_attempts`, `locked_until`, `preferences_json`.
   - Add Role Enum: `ADMIN`, `LEAD_INVESTIGATOR`, `INVESTIGATOR`, `ANALYST`, `VIEWER`.
2. **Case Extensions & Tenancy:**
   - Add `created_by_user_id` (ForeignKey to `users.id`).
   - Add `priority` (`Low`, `Medium`, `High`, `Critical`).
   - Create `case_members` association table for multi-investigator case assignment.
3. **New Forensic Core Entities:**
   - `ChainOfCustodyRecord`: Immutable append-only log of evidence actions.
   - `CloudConnection`: Cloud provider credentials, connection status, sync telemetry.
   - `StorageConnection`: External storage repositories (S3, Blob, Drive, Local).
   - `AlertRecord`: Real-time forensic alert triage records.
   - `AuditLogRecord`: System administrator action audit trail.
   - `DatasetRegistryRecord`: Formal academic dataset provenance and license register.

---

## 12. Required Cloud Architecture Changes

1. **Modular Connector Package (`backend/app/cloud/`):**
   - `base_connector.py`: Abstract base class defining `test_connection()`, `fetch_events()`, `stream_events()`, `normalize_event()`.
   - `connector_manager.py`: Connector registry and lifecycle manager.
   - `schemas.py`: Standardized `UnifiedCloudEvent`.
   - `normalizer.py`: Normalizes vendor-specific audit events into `UnifiedCloudEvent`.
   - `aws/`: CloudTrail, S3 audit, CloudWatch, IAM.
   - `azure/`: Activity Logs, Blob Storage, Entra ID.
   - `gcp/`: Cloud Audit Logs, Cloud Storage.
2. **Deduplication Engine:** Deterministic hashing on provider `event_id` and raw payload hash.

---

## 13. Required UI Changes

1. **Structured Navigation:** Group sidebar into Overview, Investigations, Threat Analysis, Cloud, Research, Reports & Custody, Administration, and Settings.
2. **New Dedicated Views:**
   - Live Monitoring (`/monitoring`)
   - Cloud Connections (`/cloud/connections`)
   - Connected Storage (`/storage/connections`)
   - Evidence Graph (`/evidence-graph`)
   - Chain of Custody (`/custody`)
   - Alerts (`/alerts`)
   - Audit Logs (`/audit-logs`)
3. **Comprehensive Settings Console:** 12 full configuration sections.
4. **Design System & Themes:** Implement Dark, Light, High Contrast Dark, High Contrast Light, and Accent Color selection via CSS design tokens.

---

## 14. Dependencies That Must Be Added

1. **Cryptography & Authentication:** `PyJWT>=2.8.0`, `cryptography>=42.0.0` (already installed and verified in Phase A).
2. **PostgreSQL Compatibility:** `psycopg2-binary>=2.9.9` or `asyncpg>=0.29.0` (for optional PostgreSQL/Supabase runtime).
3. **Cloud & AI:** Mockable connector abstractions with zero external API hard dependencies for the test suite. Optional `google-genai` for Gemini explanation layer.

---

## 15. Migration Risks & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **SQLite to PostgreSQL Dialect Discrepancies** | Breaking SQL queries or JSON columns | Use SQLAlchemy generic `JSON` and `DateTime(timezone=True)` types compatible with both SQLite and PostgreSQL. |
| **Data Loss During Schema Upgrades** | Loss of existing cases in `database.db` | Create non-destructive additive migrations; populate default roles and tenancy for existing records. |
| **Test Suite Regression** | Breaking existing 41 tests | Run the full test suite after each atomic step; preserve existing API contracts. |
| **Cloud Credential Leakage** | Exposing API secrets in frontend or Git | Never return secrets in API responses; use Fernet symmetric encryption for stored tokens. |
| **Performance Degradation** | Large memory dumps or cloud streams blocking event loop | Use FastAPI background tasks and asynchronous ingestion queues. |

---

## 16. Phased Implementation Strategy

Following the prompt's explicit development sequence, implementation will proceed systematically:
1. **Phase B (Steps 2, 3, 4):** Authentication, Role-Based Access Control (RBAC), and Case-Level Tenancy Authorization.
2. **Phase C (Step 5):** Immutable Chain of Custody and Evidence Provenance.
3. **Phase D (Step 6):** Investigation Mode Volatility & Timestamp Purity (Zero Synthetic Fallback).
4. **Phase E (Steps 7, 8):** Database PostgreSQL/Supabase Readiness and Cloud Connector Abstraction.
5. **Phase F–H (Steps 9–14):** AWS, Azure, and GCP Provider Connectors & Cloud Storage.
6. **Phase I–L (Steps 15–19):** Unified Timestamps, Deduplication, Monitoring, Evidence Graph, and Alerts.
7. **Phase M–O (Steps 20–22):** Optional Gemini Explanation Layer, 12-Section Settings Console, Themes, and Enterprise Dashboard.
8. **Phase P (Steps 23–25):** Security, Performance, and Research Benchmark Hardening.

---

*Phase A Foundation is verified. Ready to proceed with Phase B (Authentication, RBAC & Case Authorization).*
