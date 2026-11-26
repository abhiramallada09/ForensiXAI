# ForensiX AI

> **Official Academic Project Title:**
> *Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery*

ForensiX AI is an AI-assisted digital forensics and evidence reconstruction web application. Designed for digital forensic investigators, DFIR analysts, cybersecurity students, and academic researchers, it enables controlled investigation case management, evidence integrity verification, volatile memory analysis (via Volatility 3), chronological timeline reconstruction, and anti-forensic anomaly detection.

---

## Forensic Integrity & Safety Principles
1. **Never Execute Evidence:** The system functions strictly as an analytical pipeline; uploaded evidence files are stored read-only and never executed.
2. **Cryptographic Provenance:** Automatic SHA-256 calculation upon ingestion with immutable evidence registers.
3. **Probabilistic Transparency:** Clearly distinguishes between directly observed evidence and inferred or reconstructed events using five strict classifications:
   - `OBSERVED`: Directly present in the evidence.
   - `CORRELATED`: Supported by multiple independent artifacts.
   - `RECONSTRUCTED`: Inferred from available evidence.
   - `SUSPICIOUS`: Evidence contains an anomaly or inconsistency.
   - `UNKNOWN`: Insufficient evidence to make a conclusion.
4. **Research Prototype Notice:** Reconstruction results are probabilistic unless directly supported by evidence. AI findings require investigator verification.

---

## Technology Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, TanStack Query, React Router.
- **Backend:** Python 3.10+, FastAPI, Uvicorn, SQLAlchemy, Pydantic v2.
- **Database:** SQLite (local-first; migration-ready for PostgreSQL).
- **Forensic & ML Engines (Phases 3–14):** Volatility 3, Scikit-learn, PyTorch, ReportLab.

---

## Directory Structure
```
forensix-ai/
├── .skills/                          # Project specialized agent skills
├── backend/
│   ├── app/
│   │   ├── api/                      # REST API endpoints (v1)
│   │   ├── core/                     # Config, DB session, security
│   │   ├── models/                   # SQLAlchemy relational models
│   │   ├── services/                 # Business logic services
│   │   ├── forensics/                # Forensic extraction modules
│   │   ├── ai/                       # ML & DL models
│   │   ├── reconstruction/           # Timeline and trace reconstruction
│   │   ├── anti_forensics/           # Anti-forensics & anomaly checks
│   │   └── reports/                  # Report generators
│   └── tests/                        # Automated backend tests
├── frontend/                         # React + TypeScript + Tailwind UI
├── data/
│   ├── uploads/                      # Read-only original evidence storage
│   ├── working/                      # Analysis working copies
│   └── reports/                      # Exported forensic reports
├── models/                           # Serialized ML model weights
├── docs/                             # Academic & architectural documentation
├── scripts/                          # Automation and dataset scripts
├── .env.example
├── .gitignore
└── requirements.txt
```

---

## Quickstart & How to Run

You can run ForensiX AI either via the convenient one-click launch scripts or manually from terminal windows.

### Method 1: One-Click Launch Scripts (Windows)

1. **Start Backend Server:**
   Double-click `run_backend.bat` (or run `.\run_backend.bat` in PowerShell).
   - Starts the FastAPI backend at `http://127.0.0.1:8000`.
   - Swagger API documentation is available at `http://127.0.0.1:8000/docs`.

2. **Start Frontend Web Application:**
   Double-click `run_frontend.bat` (or run `.\run_frontend.bat` in PowerShell).
   - Starts Vite React development server at `http://localhost:5173`.

---

### Method 2: Manual Command-Line Startup

#### Terminal 1 — Backend (FastAPI):
```powershell
# From project root:
py -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```
*(Alternatively, if using `.venv`: `.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload`)*

#### Terminal 2 — Frontend (React + Vite):
```powershell
cd frontend
npm install
npm run dev
```

---

### Method 3: Free Cloud Hosting (Render + Vercel)

Deploy ForensiX AI live to the cloud on free tiers:
- **Backend:** Hosted on **Render** (Free Web Service) via [`render.yaml`](render.yaml) or `./build.sh`
- **Frontend:** Hosted on **Vercel** (Free Web App) with SPA routing via `vercel.json`
- **Database:** **MongoDB Atlas** M0 Cluster (permanent credentials & audit logs)
- 👉 **Step-by-Step Guide:** [**Free Hosting Deployment Guide (Render + Vercel)**](docs/FREE_HOSTING_DEPLOYMENT_GUIDE.md)

Open your browser to:
- **Web Application UI:** [http://localhost:5173](http://localhost:5173)
- **Interactive REST API Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **API Health Check:** [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health)

---

### Authentication & User Credentials

ForensiX AI includes complete user authentication and account registration storing investigator credentials in `database.db`:

- **Sign In & Sign Up:** Navigate to `http://localhost:5173/login`.
- **Pre-Seeded Default Accounts:**
  - **Lead Examiner:** `abhiram` (or `investigator@forensix.ai`) | Password: `Password123!`
  - **DFIR Analyst:** `analyst` (or `analyst@forensix.ai`) | Password: `Password123!`
- **Sign Up / Custom Accounts:** You can register custom or temporary investigator accounts via the **Sign Up** tab.
- **Account Database Reference:** A database accounts reference drawer is accessible on the login page to view registered accounts stored in `database.db`.

---

### Running Automated Verification & Tests

To execute the full test suite and workflow validation scripts:

```powershell
# Run all 54 automated backend test cases (using isolated test database)
.venv\Scripts\pytest backend/tests -v

# Verify live runtime backend health
.venv\Scripts\python scripts/verify_services.py

# Check frontend TypeScript compilation & production build
cd frontend
npm run build
```

---

### Core Investigation Workflows

Once logged in at `http://localhost:5173`:
1. **Create Case:** Navigate to **Cases** and register an investigation case (e.g., `CAS-2026-LIVE`).
2. **Advanced Evidence Ingestion:** Ingest individual files, batch archives, preserved folder trees via `webkitdirectory`, forensic disk images (`.raw`, `.dd`, `.E01`), event logs (`.evtx`), or Volatility 3 memory captures into the read-only vault with automatic SHA-256 calculation.
3. **Analyst Suspicion & Review Queue:** Flag anomalies during active analysis. Triage unreviewed hypotheses under `SUSPICIOUS` classification and convert substantiated findings into official courtroom-admissible findings.
4. **Volatility Kernel Forensics:** Run process tree extraction, network socket scans, and unbacked executable RWX VAD detection.
5. **Deleted File & Carving Analysis:** Detect MFT remnants, closed handles, and carve header signatures (`4D 5A`, `50 4B`).
6. **Timestamp Reconstruction:** Correlate conflicting MACB timestamps and bound probable event windows $[T_{\text{start}}, T_{\text{end}}]$.
7. **Anti-Forensic Analysis:** Automatically detect timestomping, audit log wiping (Event 1102), and secure deletion commands.
8. **Cloud Sources & Cross-Correlation:** Connect AWS CloudTrail/S3, Azure Activity Blobs, and GCP Audit sinks to cross-correlate SaaS/IaaS events with endpoint memory.
9. **Chain of Custody & Court Admissibility:** Audit the immutable HMAC-SHA256 tamper-sealed ledger compliant with FRE 902(11)/902(14).
10. **Forensic Examination Reports:** Compile and export standardized evidentiary PDF reports.

