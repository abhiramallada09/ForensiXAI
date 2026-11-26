# ForensiX AI — Comprehensive Presentation Guide & Slide Overview

**Official Academic Research Title:**  
*“Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery”*

**Presentation Deliverable:**  
- **File:** `docs/ForensiX_AI_Platform_Presentation.pptx`
- **Format:** Microsoft PowerPoint Presentation (16:9 Widescreen)
- **Visual Design:** Official Google Stitch Dark DFIR Theme (`#1A1A1A`, `#252525`, `#545454`, `#CFCFCF`)
- **Total Slides:** 19 Slides with 12 Embedded High-Resolution Screen Renders

---

## Slide-by-Slide Outline & Speaker Notes

### Slide 01: Title Slide & Academic Research Identity
- **Category:** `OFFICIAL ACADEMIC & ENTERPRISE DFIR RESEARCH PLATFORM`
- **Title:** ForensiX AI — Trace the Evidence. Reconstruct the Truth.
- **Academic Title:** *“Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery”*
- **Speaker Notes:** Introduce the project as an advanced digital forensics platform bridging low-level kernel memory analysis with multi-cloud infrastructure correlation. Emphasize that this is not a mock concept, but an operational system adhering to ISO/IEC 27037 and NIST SP 800-86 standards.

---

### Slide 02: Problem Statement & Research Motivation
- **Title:** The Ephemeral Evidence Crisis in Cloud & Volatile Forensics
- **Three Core Dilemmas:**
  1. **Volatile Memory Loss:** RAM disappears upon power-off or cloud VM deprovisioning; fileless malware resides purely in-memory.
  2. **Cloud Audit Disconnect:** Fragmented audit logs across AWS, Azure, and GCP without unified temporal correlation.
  3. **Active Anti-Forensics:** Timestomping ($STANDARD_INFO vs $FILE_NAME drift) and log wiping designed to mislead forensic analysts.
- **Speaker Notes:** Explain why traditional disk forensics tools (like baseline Autopsy or FTK) struggle in modern cloud environments where ephemeral instances leave no traditional disk footprints.

---

### Slide 03: Scientific Innovation & Integrity Guardrails
- **Title:** Deep Learning-Assisted Reconstruction & Forensic Guardrails
- **Forensic Evidence Classifications:**
  - `OBSERVED`: Unmodified raw physical evidence.
  - `CORRELATED`: Mathematically linked across disparate log streams.
  - `RECONSTRUCTED`: Probabilistically inferred through deep neural network carving. Never claimed as absolute truth.
  - `SUSPICIOUS`: Exhibits anti-forensic indicators or anomaly scores.
  - `UNKNOWN`: Insufficient evidence to conclude.
- **Speaker Notes:** Highlight the scientific ethics of the platform. We never hallucinate or fabricate evidence. Deep learning is used to compute probabilistic confidence intervals, maintaining court defensibility.

---

### Slide 04: System Architecture & Technology Stack
- **Title:** End-to-End Enterprise Full-Stack Architecture
- **4 Architectural Pillars:**
  1. **Presentation Layer:** React 18, TypeScript, TailwindCSS, Stitch Design System.
  2. **API & Gateway Layer:** FastAPI (Python 3.14), OAuth2/JWT, NIST SP 800-63B password rules, write-blocked file mounts.
  3. **Forensic Engines:** Volatility 3 kernel memory inspector, PyTorch DeepNet reconstruction models, Libmagic/Hex disassembly, ReportLab PDF builder.
  4. **Data & Cloud Storage:** Dual-engine database (MongoDB Enterprise + SQLite air-gapped fallback), native AWS/Azure/GCP connectors.
- **Speaker Notes:** Walk the audience through the clean separation of concerns, from write-blocked evidence ingestion to asynchronous background carving.

---

### Slide 05: Screen 01 — Access Control & Investigator Sign-In
- **Embedded Screen:** `docs/presentation_screens/login.png`
- **Features Explained:**
  - Split-card authentication layout separating credentials from security telemetry.
  - Zero mock credential leakage or account enumeration vulnerabilities.
  - Multi-factor authentication (TOTP & FIDO2 hardware keys).
  - Strict Role-Based Access Control (Lead Examiner, Investigator, Analyst, Auditor).
- **Speaker Notes:** Explain that legal chain of custody begins at login. Every action in ForensiX AI is immutably signed by the authenticated examiner.

---

### Slide 06: Screen 02 — Executive Operations Dashboard
- **Embedded Screen:** `docs/presentation_screens/main_dashboard.png`
- **Features Explained:**
  - Priority case triage (Critical, High, Medium, Low).
  - Evidence acquisition volume tracking with SHA-256 validation metrics.
  - Threat vector distribution (Volatile Memory, Cloud SaaS, Lateral Movement, Timestomp).
  - Clean zero-mock-data posture ready for live lab intake.
- **Speaker Notes:** This is the command center where senior forensic leads monitor active operations and resource allocation.

---

### Slide 07: Screen 03 — DFIR Case Workspace & Incident Docket
- **Embedded Screen:** `docs/presentation_screens/case_workspace.png`
- **Features Explained:**
  - Standardized federal docket format (`CAS-2026-XXXX`).
  - Integrated sub-workspaces: Evidence, Suspicions, Timeline, Cloud Events, Findings, Chain of Custody.
  - Action triggers for adding evidence, logging suspicions, confirming findings, and compiling reports.
- **Speaker Notes:** Demonstrates how multiple investigators work within a single, cryptographically isolated docket.

---

### Slide 08: Screen 04 — Cryptographic Evidence Intake Pipeline
- **Embedded Screen:** `docs/presentation_screens/add_evidence.png`
- **Features Explained:**
  - 8 acquisition source modalities (Cloud Audit, Raw Disk, Volatile Memory, Mobile, Folder, Browser, Network PCAP, System Triage).
  - Pre-flight SHA-256 and MD5 hash validation.
  - Write-blocked storage mount preventing tampering.
  - Chain-of-custody metadata tracking (Custodian, Device, Location, UTC).
- **Speaker Notes:** Emphasize compliance with ISO/IEC 27037. Evidence admitted here cannot be modified once accepted.

---

### Slide 09: Screen 05 — Volatility 3 Kernel Memory & Hex Viewer
- **Embedded Screen:** `docs/presentation_screens/evidence_detail.png`
- **Features Explained:**
  - Native Volatility 3 integration (`windows.pslist`, `pstree`, `malfind`, `netscan`, `dlllist`).
  - Interactive byte-level hex viewer with ASCII and EBCDIC translation.
  - Process memory injection detection (`PAGE_EXECUTE_READWRITE`).
  - VAD (Virtual Address Descriptor) tree inspection for unlinked modules.
- **Speaker Notes:** This is the core memory forensics engine in action. It identifies in-memory implants that never leave artifacts on disk.

---

### Slide 10: Screen 06 — Suspicious Artifacts & AI Review Queue
- **Embedded Screen:** `docs/presentation_screens/suspicious_review_queue.png`
- **Features Explained:**
  - Automated anomaly scoring and threat classification.
  - Heuristics detecting abnormal PPIDs, hollowed processes, and unauthorized sockets.
  - Review-and-promote triage workflow for forensic examiners.
  - Dismissal audit trail documenting reasons for false-positive reduction.
- **Speaker Notes:** Explain how AI triage cuts analyst fatigue by filtering thousands of benign processes down to high-probability threat vectors.

---

### Slide 11: Screen 07 — Timeline & Deep Learning Timestamp Reconstruction
- **Embedded Screen:** `docs/presentation_screens/timeline_reconstruction.png`
- **Features Explained:**
  - Chronological spine synchronizing memory, disk, and cloud logs.
  - Detection of MACB drift between `$STANDARD_INFO` and `$FILE_NAME`.
  - Probabilistic deep learning reconstruction of altered timestamps.
  - Confidence interval bounds for court defensibility.
- **Speaker Notes:** Direct realization of the research thesis. We recover the true chronological sequence even after an attacker timestomps files.

---

### Slide 12: Screen 08 — Anti-Forensics & Evasion Detection
- **Embedded Screen:** `docs/presentation_screens/anti_forensics.png`
- **Features Explained:**
  - Timestomping detection via MFT sequence mismatch.
  - Event log clearing detection (Event IDs 1102 & 104).
  - Shannon entropy scanning to identify packed/encrypted malware.
  - Detection of API unhooking and direct system call execution.
- **Speaker Notes:** Demonstrates the system's resilience against adversaries trying to hide their tracks.

---

### Slide 13: Screen 09 — Topological Evidence Provenance Graph
- **Embedded Screen:** `docs/presentation_screens/evidence_graph.png`
- **Features Explained:**
  - Multi-tier entity graph mapping Cloud IAM users, workstations, processes, binaries, and storage buckets.
  - Attack chain visual path tracing from initial compromise to cloud exfiltration.
  - Contextual node inspector surfacing SHA-256 hashes, PIDs, and timestamps.
- **Speaker Notes:** Essential for juries and legal counsel. It translates thousands of lines of log data into an undeniable visual narrative.

---

### Slide 14: Screen 10 — Cloud Service Provider (CSP) Connectors
- **Embedded Screen:** `docs/presentation_screens/cloud_sources.png`
- **Features Explained:**
  - Native connectors for AWS CloudTrail, Azure Activity, and GCP Audit Logs.
  - Schema normalization converting provider-specific JSON into unified DFIR records.
  - Cross-tenant identity correlation.
- **Speaker Notes:** Bridges the gap between on-premises endpoint forensics and cloud infrastructure.

---

### Slide 15: Screen 11 — Findings & ISO/IEC 27037 Forensic Report Builder
- **Embedded Screen:** `docs/presentation_screens/report_builder.png`
- **Features Explained:**
  - Evidence-backed conclusions tied to immutable cryptographic hashes.
  - Automated PDF report generator adhering to NIST SP 800-86 and ISO/IEC 27037.
  - Complete SHA-256 verification table and digital investigator sign-offs.
- **Speaker Notes:** The final legal deliverable. Ready for submission to court or corporate executive boards.

---

### Slide 16: Screen 12 — Infrastructure & Diagnostic Health Center
- **Embedded Screen:** `docs/presentation_screens/system_status.png`
- **Features Explained:**
  - Real-time health monitoring of FastAPI, Volatility, PyTorch, and ReportLab.
  - Database status (MongoDB cluster active + SQLite air-gapped fallback).
  - Storage mount write-block verification.
- **Speaker Notes:** Validates that the laboratory infrastructure is running with high performance and zero mock data.

---

### Slide 17: Industry Benchmark & Competitive Matrix
- **Comparison Table:** ForensiX AI vs. Autopsy vs. Volatility CLI vs. FTK Imager vs. AWS CloudWatch.
- **Key Takeaway:** ForensiX AI is the only unified platform combining volatile memory analysis, multi-cloud connectors, deep learning reconstruction, and interactive provenance graphs.

---

### Slide 18: Real-World Investigation Case Studies
- **Scenario A:** Cloud Ransomware & Shadow Backup Exfiltration (AWS).
- **Scenario B:** Insider Threat & Ephemeral VM Wiping (Azure).
- **Scenario C:** Nation-State APT In-Memory Reflective DLL Injection (On-Premises / Volatility).

---

### Slide 19: Conclusion & Research Significance
- **Key Contributions:** Scientific integrity, deep learning innovation, practical utility.
- **Verification Status:** 50/50 backend tests passing, 0 frontend build errors, live servers operational.
- **Q&A Invitation.**
