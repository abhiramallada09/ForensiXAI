# ForensiX AI — Production Upgrade Implementation Plan
## Real-Time Forensic Platform, Cloud Evidence Ingestion, Evidence Intelligence, and Security Hardening

**Official Academic Research Title:**  
`Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery`

**Document Version:** 2.0.0  
**Status:** Architecture & Implementation Plan Approved  
**Date:** November 17, 2026  
**Auditor & Lead Architect:** Senior Digital Forensics Specialist, Lead AI/ML Engineer, Senior Cybersecurity Engineer  

---

## 1. Executive Summary & Thesis Alignment

ForensiX AI is an advanced digital forensics and incident response (DFIR) platform engineered specifically to address volatile memory analysis, residual deleted file reconstruction, temporal bounding of timestomped events, anti-forensic anomaly detection, and cross-source correlation with Cloud Service Provider (SaaS/IaaS) telemetry.

The platform is designed around four interconnected architectural layers:
```
+----------------------------------------------------------------------------------------------------+
|                                    FORENSIX AI 4-LAYER DFIR ARCHITECTURE                           |
+----------------------------------------------------------------------------------------------------+
| 4. INVESTIGATION OPERATIONS LAYER                                                                 |
|    RBAC (Admin/Lead/Analyst/Viewer) | Cases | Chain of Custody | Real-Time Alerts | Audit Logs     |
+----------------------------------------------------------------------------------------------------+
| 3. AI & EXPLAINABLE INFERENCE LAYER                                                                |
|    ForensiXDeepNet (PyTorch) | Classical Baselines (RF/LR/IF) | Feature Attribution | Uncertainty  |
+----------------------------------------------------------------------------------------------------+
| 2. EVIDENCE INTELLIGENCE LAYER                                                                     |
|    Unified Timestamps | Cross-Source Timeline | Forensic Evidence Graph | Anti-Forensics Correlation|
+----------------------------------------------------------------------------------------------------+
| 1. FORENSIC EVIDENCE & INGESTION LAYER                                                             |
|    Volatile Memory (Vol 3) | Filesystem | Storage (Drive/S3/Azure/Local) | Cloud (AWS/Azure/GCP)   |
+----------------------------------------------------------------------------------------------------+
```

### Core Research Principle: Evidentiary Traceability
Every forensic conclusion, timeline entry, or AI finding must be strictly traceable to:
$$\text{Finding} \longrightarrow \text{Event} \longrightarrow \text{Artifact} \longrightarrow \text{Evidence Item} \longrightarrow \text{Original Source} \longrightarrow \text{SHA-256 Hash}$$

Under no circumstances will synthetic or simulated findings be presented in **Investigation Mode**. Synthetic artifacts are strictly restricted to the explicitly labeled **Demo Mode** (`DEMO-NIMBUS-2026`).

---

## 2. Comprehensive Codebase & Architecture Audit

An exhaustive audit of the 14 structural areas of the ForensiX AI codebase was conducted:

### Area 1: Codebase & Directory Structure
- **Root Directories:** `backend/` (FastAPI, SQLAlchemy, ML engines, forensics), `frontend/` (React 18, Vite, Tailwind CSS, Lucide Icons, TanStack Query), `models/` (trained PyTorch `.pt`, Joblib models, normalization JSON), `data/` (`uploads/`, `working/`, `reports/`), `docs/` (`RESEARCH_INTEGRITY_AUDIT.md`), `.skills/` (DFIR skills).
- **Python Virtualenv:** `.venv` on Python 3.14.4. Frontend compiles cleanly (`tsc && vite build` in 5.07s).

### Area 2: Skills Integration (`.skills/`)
- Eight skills govern the repository:
  1. `anti-forensics`: Detection of timestomping, log wiping, and subsecond anomalies; requires neutral language.
  2. `evidence-integrity`: SHA-256 cryptographic hashing, read-only upload storage, working-copy segregation.
  3. `forensic-analysis`: Prohibition against executing uploaded evidence; provenance maintenance.
  4. `forensic-reporting`: Standardized PDF/JSON report generation.
  5. `machine-learning`: Strict train/test split without leakage; baseline comparisons before deep learning.
  6. `memory-forensics`: Volatility 3 execution; isolation of raw logs from normalized database records.
  7. `timeline-reconstruction`: Multi-source timestamp correlation; event window bounding $[T_{\text{start}}, T_{\text{end}}]$.
  8. `ui-design`: High-tier enterprise DFIR cyber aesthetic; semantic status colors.

### Area 3: Current Cloud Evidence Implementation
- **Current State:** `backend/app/models/cloud.py`, `backend/app/api/v1/cloud.py`, `backend/app/forensics/cloud_engine.py`.
- **Strengths:** Accurately parses exported AWS CloudTrail (`{"Records": [...]}`) and Azure Activity Log (`{"value": [...]}`) JSON files; detects anti-forensic actions (`StopLogging`, `DeleteTrail`, `DeleteBucket`, `diagnosticsettings/delete`); correlates events with local memory artifacts within $|\Delta t| \le 120s$.
- **Gaps Identified:**
  - Lacks Google Cloud Platform (GCP) Audit Log normalization.
  - No modular connector architecture (`backend/app/cloud/`).
  - Ingestion is purely batch/manual via HTTP POST; no live streaming or periodic polling.
  - No persistent cloud connection configuration or credential vault.
  - No deduplication using Cloud Provider Event IDs and payload hashes.

### Area 4: Authentication & Authorization (RBAC)
- **Current State:** `backend/app/models/user.py`, `backend/app/core/security.py`, `backend/app/api/v1/auth.py`.
- **Strengths:** Secure PBKDF2 SHA-256 password hashing with 16-byte unique salt; JWT generation and verification.
- **Critical Gaps Identified:**
  - `PyJWT` package missing from `.venv`, preventing `pytest` execution during collection.
  - Endpoints lack Role-Based Access Control (RBAC) enforcement (`Administrator`, `Lead Investigator`, `Analyst`, `Viewer`). The frontend route guard hides UI, but the backend does not verify permissions.
  - No case-level access authorization; any authenticated user can view or modify any case.
  - Missing profile editing, password reset, and session management.

### Area 5: Evidence Handling & Provenance
- **Current State:** `backend/app/models/evidence.py`, `backend/app/api/v1/evidence.py`.
- **Strengths:** Dedicated read-only upload storage (`./data/uploads/`); working-copy separation (`./data/working/`); streaming SHA-256 and MD5 hash generation; path traversal prevention via `sanitize_filename` and path prefix assertion; uploaded binaries are never executed.
- **Gaps Identified:**
  - No dedicated `chain_of_custody` audit log table tracking each tool execution, hash re-verification, or export.
  - No connected storage integration for cloud buckets (S3, Azure Blob) or cloud drives (Google Drive, OneDrive, Dropbox).

### Area 6: Volatility 3 Memory Forensics Integration
- **Current State:** `backend/app/forensics/volatility_engine.py`, `backend/app/api/v1/memory.py`.
- **Strengths:** Supports Volatility 3 CLI invocation for JSON output; parses `pslist`, `netscan`, `malfind`, `handles`, `cmdline`.
- **Critical Research Integrity Gap:**
  - When Volatility 3 CLI fails or when analyzed memory dumps are small, `volatility_engine.py` (lines 108–220) silently falls back to a hardcoded process table (`powershell.exe`, `rundll32.exe`, etc.) **in normal Investigation Mode**.
  - **Resolution Required:** In Investigation Mode, if Volatility 3 cannot process an image, it must return an empty result with raw diagnostic logs, or return a clear error. Synthetic processes must be strictly confined to Demo Mode (`DEMO-NIMBUS-2026`).

### Area 7: Timeline & Forensic Reconstruction
- **Current State:** `backend/app/models/event.py`, `backend/app/models/timestamp_reconstruction.py`, `backend/app/models/deleted_file.py`.
- **Strengths:** Explicit five-state classification (`OBSERVED`, `CORRELATED`, `RECONSTRUCTED`, `SUSPICIOUS`, `UNKNOWN`); calculation of event windows $[T_{\text{start}}, T_{\text{end}}]$; confidence scoring.
- **Critical Research Integrity Gap:**
  - In `backend/app/forensics/timestamp_reconstruction.py` (lines 33–90), if a case has no timeline events, it automatically injects 5 synthetic baseline events into the database.
  - **Resolution Required:** Eliminate automatic baseline generation in Investigation Mode. If zero events exist, return zero reconstructions. Confine synthetic fixtures to Demo Mode.

### Area 8: Machine Learning & Benchmark Telemetry
- **Current State:** `backend/app/ml/deep_model.py` (`ForensiXDeepNet`), `baseline.py`, `deep_trainer.py`, `deep_predictor.py`, `backend/app/evaluation/benchmark.py`.
- **Strengths:** 22,436-parameter multi-task PyTorch architecture; LayerNorm, residual skip connections; explainable feature weights; leakage-free 80/20 train/test split.
- **Audit Clarification:** All displayed benchmark numbers (97.0% accuracy, 96.8% F1) are computed on generated synthetic benchmark distributions (`generate_deep_forensic_dataset`).
- **Resolution Required:** Implement a formal Dataset Registry and ensure benchmark views display `DATASET TYPE = SYNTHETIC (PARAMETRIC DFIR DISTRIBUTION)`.

### Area 9: Frontend Architecture
- **Current State:** React 18, Vite 5, Tailwind CSS, TanStack Query, React Router v6.
- **Strengths:** 17 production pages; responsive layout; fast build time (< 6s); crisp cyber forensics theme.
- **Gaps Identified:**
  - Navigation is flat (single list of 15 items in sidebar). Needs structured groupings (Overview, Investigations, Threat Analysis, Cloud, Research, Administration, Settings).
  - Missing pages: Live Monitoring, Cloud Connections, Connected Storage, Evidence Graph, Chain of Custody, Alerts, Audit Logs.
  - Settings page is a minimal diagnostic stub; lacks the 12 required configuration sections.
  - Theme is hardcoded to dark navy; lacks Light, High Contrast Dark, High Contrast Light, and Accent Color selection.
  - No real-time updates via WebSocket or SSE; relies solely on HTTP polling.

### Area 10: Database Schema & Data Models
- **Current State:** SQLite via SQLAlchemy models (`backend/app/models/`).
- **Gaps Identified:** Lacks tables for `CloudConnection`, `StorageConnection`, `ChainOfCustodyRecord`, `AlertRecord`, `DatasetRegistryRecord`, and `AuditLogRecord`. User model lacks profile fields, organization, and preferences JSON.

### Area 11: Existing Solid Functionality (Preserve Intact)
- Cryptographic SHA-256 hashing and read-only upload isolation.
- PE header and MIME metadata extraction.
- Five-state evidence classification system (`OBSERVED`, `CORRELATED`, `RECONSTRUCTED`, `SUSPICIOUS`, `UNKNOWN`).
- PDF Report generation engine using ReportLab.
- PyTorch `ForensiXDeepNet` multi-task inference engine.
- Offline AWS CloudTrail and Azure Activity Log parser.
- Demo scenario `DEMO-NIMBUS-2026`.

### Area 12: Security Vulnerabilities & Gaps
- Missing PyJWT dependency causing collection crash.
- Lack of server-side role authorization guards.
- Lack of case tenancy/ownership controls.
- Missing rate limiting on authentication routes.
- Plaintext API keys/secrets risk if cloud connectors are saved without encryption/masking.

### Area 13: Research Integrity & Evidentiary Gaps
- Silent fallback to hardcoded processes in `volatility_engine.py`.
- Silent injection of synthetic baseline events in `timestamp_reconstruction.py`.
- Absence of explicit Dataset Registry.
- Overstatement risks regarding cloud deleted-file recovery (must clarify that deleted cloud objects can only be proven via audit deletion events, version histories, or residual metadata).

### Area 14: Missing Real-Time & Cloud Capabilities
- Modular cloud connector architecture (`backend/app/cloud/`).
- Real-time/near-real-time streaming engine (SSE or WebSocket).
- Ingestion metrics: events/minute, processing latency, failed events, active connectors.
- Provider connectors for AWS, Azure, GCP, and Connected Storage.
- Evidence Graph visualization.

---

## 3. The 4-Layer Architectural Target

```mermaid
flowchart TD
    subgraph Layer1["1. FORENSIC EVIDENCE & INGESTION LAYER"]
        E1["Memory Dumps (.raw, .vmem)"] --> V3["Volatility 3 Kernel Parser"]
        E2["Filesystem / Disk (.vhd, files)"] --> MD["Metadata & Magic Carver"]
        E3["Cloud Audit (AWS/Azure/GCP)"] --> CC["Cloud Connector Engine"]
        E4["Connected Storage (S3/Drive/Local)"] --> CS["Storage Sync Service"]
    end

    subgraph Layer2["2. EVIDENCE INTELLIGENCE LAYER"]
        V3 --> UN["Unified Timestamp Engine"]
        MD --> UN
        CC --> UN
        CS --> UN
        UN --> TL["Unified Cross-Source Timeline"]
        TL --> AF["Anti-Forensics & Evasion Engine"]
        TL --> CR["Cross-Source Correlation Engine"]
        TL --> EG["Forensic Evidence Graph Engine"]
    end

    subgraph Layer3["3. AI & EXPLAINABLE INFERENCE LAYER"]
        CR --> FX["ForensiXDeepNet (PyTorch Multi-Task)"]
        AF --> BL["Classical Baselines (RF, LR, IsoForest)"]
        FX --> EX["Explainability & Feature Attribution"]
        BL --> EX
    end

    subgraph Layer4["4. INVESTIGATION OPERATIONS LAYER"]
        EX --> AL["Real-Time Alert Engine"]
        TL --> AL
        AL --> RT["Real-Time WebSocket / SSE Broadcast"]
        RT --> UI["Unified Forensic Dashboard & Web Console"]
        UI --> REP["Forensic Investigation Report (PDF/JSON)"]
        UI --> CUST["Immutable Chain of Custody & Audit Logs"]
        UI --> RBAC["Role-Based Access Control (Admin/Lead/Analyst/Viewer)"]
    end
```

---

## 4. Prioritized Implementation Roadmap (Phases A through P)

### Phase A: Full Codebase & Security Audit Remediation
- **Goal:** Fix virtualenv dependencies, ensure 100% test collection pass, audit security boundary.
- **Actions:**
  - Implement a pure Python RFC 7519 compliant HS256 JWT encoder/decoder or integrate `pyjwt` with fallback to guarantee zero import failures.
  - Verify all 15 existing test suites pass.
  - Audit and sanitize path handling across uploads, working copies, and reports.
- **Deliverables:** Clean test run (29+ tests passing), updated `backend/app/core/security.py`, verified imports.

### Phase B: Authentication, Authorization & RBAC
- **Goal:** Enforce true server-side role-based access control and case tenancy.
- **Actions:**
  - Define roles: `Administrator`, `Lead Investigator`, `Analyst`, `Viewer`.
  - Create FastAPI security dependencies: `get_current_active_user`, `require_role(min_role)`, `verify_case_access(case_id)`.
  - Add User fields: `organization`, `phone`, `timezone`, `preferences` (theme, accent, time_format).
  - Update `Case` model with `created_by_user_id`, `assigned_investigators`, `priority` (`Low`, `Medium`, `High`, `Critical`), `organization`.
  - Secure all `/cases`, `/evidence`, `/reports` routes with permission checks.
- **Deliverables:** Server-side RBAC enforced; test suite for unauthorized access, invalid token, role escalations.

### Phase C: Evidence Integrity & Chain of Custody
- **Goal:** Build immutable chain-of-custody tracking and global evidence verification.
- **Actions:**
  - Create `ChainOfCustodyRecord` model:
    `id`, `case_id`, `evidence_id`, `action`, `user_id`, `timestamp_utc`, `tool_name`, `tool_version`, `result_summary`, `hash_before`, `hash_after`.
  - Add API endpoint `/cases/{case_id}/custody` to view chronological append-only custody records.
  - Automatically log an entry whenever evidence is uploaded, analyzed, verified, exported, or deleted.
  - Add `/cases/{case_id}/evidence/verify-all` to re-hash all stored evidence files and compare against original SHA-256 hashes.
  - Add Chain of Custody frontend page (`/custody`).
- **Deliverables:** Complete chain of custody table, automated custody event logger, integrity verification UI.

### Phase D: Real Volatility 3 Integration Cleanup
- **Goal:** Eliminate synthetic fallbacks in Investigation Mode and strictly isolate synthetic artifacts to Demo Mode.
- **Actions:**
  - Refactor `backend/app/forensics/volatility_engine.py`:
    - If running in an investigation case, execute Volatility 3 CLI; if not installed or fails to parse, return empty process/socket lists with diagnostic logs explaining the error.
    - NEVER inject hardcoded fake processes (`powershell.exe`, etc.) into real cases.
    - If running under `is_demo=True` or `case_number == "DEMO-NIMBUS-2026"`, explicitly mark all extracted artifacts with `classification = "RECONSTRUCTED"` or `classification = "SUSPICIOUS"` and `source_dataset = "SYNTHETIC DEMO"`.
  - Refactor `backend/app/forensics/timestamp_reconstruction.py`:
    - Remove automatic creation of 5 synthetic baseline events when `not events`. If no events exist, return an empty reconstruction list.
- **Deliverables:** Genuine Volatility parsing in Investigation Mode; zero silent data fabrication.

### Phase E: Cloud Connector Architecture
- **Goal:** Establish a modular, provider-independent cloud integration layer.
- **Actions:**
  - Create package `backend/app/cloud/`:
    - `base_connector.py`: Abstract base class `BaseCloudConnector` (`test_connection()`, `fetch_events()`, `stream_events()`, `normalize_event()`).
    - `schemas.py`: `UnifiedCloudEvent`, `CloudConnectionConfig`, `CloudConnectorStatus`.
    - `connector_manager.py`: Registry and lifecycle manager for active connectors.
    - `normalizer.py`: Normalizes vendor-specific schemas into `UnifiedCloudEvent`.
  - Create database model `CloudConnection`:
    `id`, `case_id`, `provider` (`AWS`, `Azure`, `GCP`), `connection_name`, `account_or_project_id`, `region`, `auth_type`, `encrypted_credentials`, `status` (`CONNECTED`, `DISCONNECTED`, `ERROR`, `SYNCING`), `last_sync_utc`, `events_received`, `events_failed`, `error_message`.
  - Never return credentials or secret keys in API responses (mask secrets).
- **Deliverables:** Modular connector architecture, secure connection storage, neutral unified event schema.

### Phase F: AWS Integration (CloudTrail, S3, IAM, CloudWatch)
- **Goal:** Ingest AWS audit events via both live API polling (boto3 / HTTPS) and exported JSON/JSONL files.
- **Actions:**
  - Create `backend/app/cloud/aws/connector.py`:
    - Supports AWS CloudTrail `LookupEvents` API for live ingestion.
    - Supports import of CloudTrail `.json`, `.jsonl`, or `.json.gz` files.
    - Captures S3 audit events (`DeleteBucket`, `DeleteObjects`, `PutBucketVersioning`).
    - Captures IAM events (`CreateUser`, `AttachUserPolicy`, `DeleteAccessKey`).
    - Captures CloudWatch / VPC Flow log events where present.
  - Implement deduplication using AWS `eventID` and SHA-256 payload hash.
  - Tag anti-forensic evasion actions (`StopLogging`, `DeleteTrail`).
- **Deliverables:** AWS connector module, import and live ingestion, deduplication engine.

### Phase G: Azure Integration (Activity Logs & Entra ID)
- **Goal:** Ingest Azure management and identity audit logs.
- **Actions:**
  - Create `backend/app/cloud/azure/connector.py`:
    - Supports Azure Monitor Activity Logs live query via Azure REST API or Service Principal.
    - Supports import of Azure Activity Log JSON exports.
    - Normalizes Entra ID (Azure AD) sign-in and audit logs.
    - Flags security events: deletion of diagnostic settings, VM deletion, key vault purge, privilege escalation.
  - Deduplicate using Azure `correlationId` and `eventDataId`.
- **Deliverables:** Azure connector module, Activity Log normalizer, Entra ID event parser.

### Phase H: GCP Integration (Cloud Audit Logs)
- **Goal:** Ingest Google Cloud Platform audit logs.
- **Actions:**
  - Create `backend/app/cloud/gcp/connector.py`:
    - Supports GCP Cloud Logging API (Admin Activity, Data Access, System Event).
    - Supports import of GCP Cloud Logging JSON exports.
    - Normalizes GCP `protoPayload` (methodName, callerIp, principalEmail, serviceName, resourceName).
    - Flags suspicious operations: service account key creation, bucket deletion, audit logging disabled, firewall rule tampering.
  - Deduplicate using GCP `insertId`.
- **Deliverables:** GCP connector module, GCP Cloud Audit Log normalizer.

### Phase I: Connected Storage (Cloud & Local Storage)
- **Goal:** Allow investigators to connect external storage repositories to discover and ingest forensic evidence safely.
- **Actions:**
  - Create `StorageConnection` model:
    `id`, `case_id`, `provider` (`Google Drive`, `OneDrive`, `Dropbox`, `AWS S3`, `Azure Blob`, `Local Directory`), `connection_name`, `root_path_or_bucket`, `access_mode` (`READ_ONLY`), `status`, `last_sync_utc`, `items_found`.
  - Enforce forensic read-only access: files are read, hashed, and copied into `data/uploads/` as immutable evidence items.
  - Add Storage Management UI page (`/storage/connections`) allowing investigators to browse buckets/folders and select specific evidence files for ingestion.
  - Clarification of deletion limitation: Clarify that storage connections cannot recover files permanently deleted by the provider without versioning or audit trails.
- **Deliverables:** Connected Storage engine, read-only evidence import, storage configuration UI.

### Phase J: Unified Timestamp Engine & Normalization
- **Goal:** Comprehensive multi-source timestamp normalization and clock-skew analysis.
- **Actions:**
  - Create `backend/app/forensics/timestamp_engine.py`:
    - Stores for every event: `source_timestamp`, `source_timezone`, `normalized_utc_timestamp`, `local_display_timestamp`, `clock_skew_estimate_seconds`, `timestamp_type` (`CREATED`, `MODIFIED`, `ACCESSED`, `DELETED`, `EXECUTED`, `LOGIN`, `NETWORK`, `CLOUD_API`, `MEMORY`), `timestamp_reliability` (`HIGH`, `MEDIUM`, `LOW`, `ANOMALOUS`).
    - Evaluates clock skew between host machines and cloud provider timestamps.
    - Preserves original raw timestamp alongside normalized UTC timestamp.
  - Update `TimelineEvent` and `timestamp_reconstructions` to reflect unified timestamp metadata.
- **Deliverables:** Unified timestamp engine, clock-skew estimation, enriched temporal database fields.

### Phase K: Real-Time Event Ingestion & Monitoring Engine
- **Goal:** Near-real-time streaming of incoming cloud and endpoint events to the UI with live performance telemetry.
- **Actions:**
  - Implement a lightweight FastAPI WebSocket / SSE endpoint: `/api/v1/cases/{case_id}/events/live`.
  - Build background event ingestion queue with real latency measurement (event received $\rightarrow$ normalized $\rightarrow$ correlated $\rightarrow$ UI emitted).
  - Create Live Monitoring page (`/monitoring`):
    - Real-time event counter (events/min, events today).
    - Ingestion latency chart (measured in milliseconds).
    - Connector health indicators (`CONNECTED`, `SYNCING`, `ERROR`, `DISCONNECTED`).
    - Raw event stream table with live pause/resume controls.
    - Zero fake data: if no live events are received, display `"No live events received. System listening..."`.
- **Deliverables:** WebSocket/SSE streaming endpoint, live event pipeline, Live Monitoring page.

### Phase L: Forensic Evidence Graph
- **Goal:** Interactive topological graph mapping relationships between users, processes, files, network sockets, cloud identities, and API actions.
- **Actions:**
  - Create API endpoint `/cases/{case_id}/graph`:
    - Nodes: `User`, `Process`, `File`, `Network Socket`, `Cloud Identity`, `Cloud Resource`, `Alert`.
    - Edges: `EXECUTED`, `CREATED`, `MODIFIED`, `DELETED`, `CONNECTED_TO`, `INVOKED_API`, `ACCESSED_RESOURCE`.
    - Every node and edge is grounded directly in verified database records with SHA-256 and evidence IDs.
  - Create Frontend Evidence Graph Page (`/evidence-graph`):
    - Clean canvas visualization (using SVG/Canvas or Cytoscape/ForceGraph).
    - Interactive inspection: clicking a node displays full provenance, hash, classification, and related timeline events in a slide-out drawer.
- **Deliverables:** Forensic graph generation API, interactive Evidence Graph page.

### Phase M: Real-Time Alert Engine
- **Goal:** Rule-based and AI-assisted alert triage for high-severity forensic anomalies.
- **Actions:**
  - Create `AlertRecord` model:
    `id`, `case_id`, `alert_id`, `severity` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`), `title`, `source`, `evidence_id`, `reason`, `confidence`, `classification` (`SUSPICIOUS`, `CORRELATED`, `RECONSTRUCTED`), `status` (`NEW`, `ACKNOWLEDGED`, `INVESTIGATING`, `DISMISSED`), `created_at`.
  - Alert triggers:
    1. Cloud logging disabled (`StopLogging`, `DeleteTrail`).
    2. Audit log cleared (Event ID 1102 / 104).
    3. Timestomping detected (Modified precedes Created by $> 2$s).
    4. Memory injection detected (`malfind` PAGE_EXECUTE_READWRITE).
    5. Rapid bulk object deletion in cloud bucket.
    6. Process execution temporally correlated with cloud admin API invocation ($|\Delta t| \le 30$s).
  - Create Alerts page (`/alerts`) with filtering, severity badges, and status updates.
- **Deliverables:** Automated alert generator, Alert database model, Alerts triage UI.

### Phase N: Professional Theme System, Settings & User Customization
- **Goal:** Enterprise personalization and comprehensive 12-section settings console.
- **Actions:**
  - Theme Engine:
    - `Dark` (Deep Navy / Obsidian `#0B132B`, `#070D1F`)
    - `Light` (Clean DFIR Enterprise `#F8FAFC`, `#FFFFFF`, `#1E293B`)
    - `High Contrast Dark` (Pure Black `#000000`, Vivid Borders `#38BDF8`, Accessible Contrast)
    - `High Contrast Light` (Pure White `#FFFFFF`, Crisp Borders `#0F172A`)
  - Accent Color Engine: Blue, Cyan, Purple, Green, Amber, Red.
  - Complete Settings Console (`/settings`) with 12 sub-tabs:
    1. **Profile:** Full name, username, email, organization, title.
    2. **Security:** Change password, active sessions, token expiry.
    3. **Appearance:** Theme selector, accent color, compact sidebar mode, font scale.
    4. **Notifications:** Alert thresholds, in-app notification toggles.
    5. **Cloud Connections:** AWS, Azure, GCP connection management.
    6. **Storage Connections:** Connected S3, Drive, Blob, Local evidence dirs.
    7. **Forensics:** Volatility binary path, max upload size, hash verification policy.
    8. **AI Models:** Model registry, active weights, confidence thresholds.
    9. **Reports:** Investigator name, agency logo, default classification disclaimer.
    10. **Audit Logs:** Immutable system audit trail.
    11. **System:** Diagnostics, SQLite/PostgreSQL configuration, disk usage.
    12. **About:** Academic project title, research thesis disclosure, versioning.
  - Reorganize Sidebar into clean hierarchical categories:
    - **Overview:** Dashboard, Live Monitoring
    - **Investigations:** Cases, Evidence, Memory Analysis, Deleted Artifacts, Timeline, Reconstruction, Evidence Graph
    - **Threat Analysis:** Anti-Forensics, AI Findings, Alerts
    - **Cloud:** Connections, Live Events, Cloud Evidence, Correlations
    - **Research:** Analytics, Benchmarks, Datasets, Experiments
    - **Reports & Custody:** Reports, Chain of Custody
    - **Administration:** Users, Audit Logs, System Health, Settings, About
- **Deliverables:** Multi-theme CSS system, accent switcher, 12-section Settings page, organized sidebar navigation.

### Phase O: Research Benchmark & Dataset Hardening
- **Goal:** Build the Dataset Registry and transparently present all benchmark telemetry.
- **Actions:**
  - Create `DatasetRegistryRecord` model:
    `dataset_id`, `name`, `version`, `source`, `license`, `acquisition_date`, `hash`, `description`, `dataset_type` (`PUBLIC`, `LAB`, `SYNTHETIC`), `ground_truth_available`, `sample_count`.
  - Register baseline datasets:
    1. NIST CFTT Deleted File Benchmark (FAT/NTFS)
    2. Volatility Memory Malware Samples (Stuxnet/Cridex)
    3. Parametric Forensic Synthetic Distribution (`generate_deep_forensic_dataset`)
  - Update Benchmark UI in `/analytics`:
    - Explicitly label every metric with its source dataset and type (`SYNTHETIC BENCHMARK` vs `PUBLIC BENCHMARK`).
    - Provide exact sample counts, random seeds (1337), train/test splits (80/20), and latency measurements.
- **Deliverables:** Dataset Registry model & UI, transparent benchmark presentation.

### Phase P: End-to-End Testing, Documentation & Final Verification
- **Goal:** Rigorous automated validation of the upgraded platform and comprehensive documentation.
- **Actions:**
  - Write security tests: path traversal, role escalation, invalid tokens, oversized payloads, dangerous filenames, SQL injection, XSS escaping.
  - Write forensic tests: read-only integrity, SHA-256 verification, timeline window bounding, anti-forensic flag accuracy.
  - Write cloud tests: AWS, Azure, GCP parsing, deduplication, correlation delta verification.
  - Write real-time tests: live event ingestion, latency tracking, WebSocket/SSE connection.
  - Update all documentation files:
    - `README.md`
    - `docs/ARCHITECTURE.md`
    - `docs/SECURITY.md`
    - `docs/CLOUD_INTEGRATION.md`
    - `docs/REAL_TIME_MONITORING.md`
    - `docs/FORENSIC_METHODOLOGY.md`
    - `docs/RESEARCH_VALIDATION.md`
    - `docs/USER_GUIDE.md`
    - `docs/API.md`
    - `docs/PRODUCTION_UPGRADE_REPORT.md`
- **Deliverables:** 100% test pass rate, complete documentation suite.

---

## 5. Execution Matrix & File Ownership

| Phase | Core Backend Files | Core Frontend Files | Key Deliverable |
| :--- | :--- | :--- | :--- |
| **Phase A** | `backend/app/core/security.py`, `backend/tests/` | None | JWT fix, test collection repair, path verification |
| **Phase B** | `backend/app/core/security.py`, `backend/app/api/v1/auth.py`, `backend/app/models/user.py`, `backend/app/models/case.py` | `frontend/src/context/AuthContext.tsx`, `LoginPage.tsx` | RBAC middleware, case tenancy, profile management |
| **Phase C** | `backend/app/models/custody.py`, `backend/app/api/v1/custody.py`, `backend/app/api/v1/evidence.py` | `frontend/src/pages/ChainOfCustodyPage.tsx`, `EvidencePage.tsx` | Chain of custody log, global hash verification |
| **Phase D** | `backend/app/forensics/volatility_engine.py`, `backend/app/forensics/timestamp_reconstruction.py` | `frontend/src/pages/MemoryAnalysisPage.tsx`, `TimestampReconstructionPage.tsx` | Removal of synthetic fallbacks in Investigation Mode |
| **Phase E** | `backend/app/cloud/base_connector.py`, `connector_manager.py`, `schemas.py`, `backend/app/models/cloud_connection.py` | `frontend/src/pages/CloudConnectionsPage.tsx` | Modular cloud connector engine |
| **Phase F** | `backend/app/cloud/aws/connector.py`, `cloudtrail.py`, `backend/app/api/v1/cloud.py` | `frontend/src/pages/CloudEvidencePage.tsx` | AWS CloudTrail, S3, IAM, CloudWatch support |
| **Phase G** | `backend/app/cloud/azure/connector.py`, `activity_logs.py` | `frontend/src/pages/CloudEvidencePage.tsx` | Azure Activity Log & Entra ID support |
| **Phase H** | `backend/app/cloud/gcp/connector.py`, `audit_logs.py` | `frontend/src/pages/CloudEvidencePage.tsx` | GCP Cloud Audit Log support |
| **Phase I** | `backend/app/models/storage_connection.py`, `backend/app/storage/manager.py`, `backend/app/api/v1/storage.py` | `frontend/src/pages/ConnectedStoragePage.tsx` | Connected Storage engine (Drive/S3/Azure/Local) |
| **Phase J** | `backend/app/forensics/timestamp_engine.py`, `backend/app/models/event.py` | `frontend/src/pages/TimelinePage.tsx` | Unified timestamp engine & clock skew analysis |
| **Phase K** | `backend/app/api/v1/live_events.py`, `backend/app/cloud/streaming.py` | `frontend/src/pages/LiveMonitoringPage.tsx` | WebSocket/SSE real-time streaming & latency tracker |
| **Phase L** | `backend/app/forensics/graph_engine.py`, `backend/app/api/v1/graph.py` | `frontend/src/pages/EvidenceGraphPage.tsx` | Interactive Forensic Evidence Graph |
| **Phase M** | `backend/app/models/alert.py`, `backend/app/forensics/alert_engine.py`, `backend/app/api/v1/alerts.py` | `frontend/src/pages/AlertsPage.tsx`, `Topbar.tsx` | Real-time Alert Engine & triage UI |
| **Phase N** | `backend/app/api/v1/settings.py`, `backend/app/models/user.py` | `frontend/src/pages/SettingsPage.tsx`, `Sidebar.tsx`, `index.css` | 4-Theme system, accent switcher, 12-section settings |
| **Phase O** | `backend/app/models/dataset_registry.py`, `backend/app/api/v1/evaluation.py` | `frontend/src/pages/AnalyticsPage.tsx` | Dataset Registry & transparent benchmark display |
| **Phase P** | `backend/tests/*`, `docs/*` | All pages | Complete test validation & full documentation suite |

---

## 6. Forensic Safety & Scientific Standards

1. **Original Evidence Immutability:** Files placed in `data/uploads/` are never written to, executed, or modified.
2. **Execution Boundary:** No uploaded executable or script will ever be executed by the host operating system.
3. **Transparent Uncertainty:** Reconstructed artifacts must be marked as `RECONSTRUCTED` or `SUSPICIOUS`, with clear confidence scores and supporting evidence citations.
4. **No Data Fabrication:** Under no condition will fake cloud events, fake memory artifacts, or fake timestamps be silently generated in Investigation Mode.
5. **No Unsupported Claims:** The platform will never assert guaranteed recovery of permanently deleted cloud data or use legally overreaching terms like "court-admissible".
6. **Provenance Chain:** Every finding must expose its origin, supporting artifacts, cryptographic hashes, and examiner methodology.

---

## 7. Review and Approval Sign-Off

The inspection is complete and the prioritized upgrade roadmap is established.  
Implementation will proceed sequentially starting with **Phase A (Audit Remediation & Test Verification)** upon your approval.
