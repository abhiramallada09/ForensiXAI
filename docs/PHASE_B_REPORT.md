# ForensiX AI — Phase B Verification Report: Authentication, RBAC & Multi-Tenant Case Isolation

**Academic Research Title:**
*"Memory Forensics for Volatile Data Analysis via Deep Learning-based Deleted File and Timestamp Reconstruction, Applied to Cloud Service Provider (SaaS/IaaS) Evidence Recovery"*

**Phase:** Phase B — Enterprise Authentication, Server-Side RBAC & Case Tenancy Authorization  
**Verification Date:** November 17, 2026  
**Status:** **PASSED & VERIFIED** (48/48 backend tests passing, frontend production bundle clean, service live)

---

## 1. Executive Summary

Phase B upgrades the ForensiX AI platform from a single-investigator prototype to an enterprise-grade, multi-user forensic investigation system. It introduces a hierarchical Role-Based Access Control (RBAC) model, strict password policies, automated account lockout for brute-force mitigation, server-side JWT session revocation via token blacklisting, and complete multi-tenant case isolation preventing Insecure Direct Object References (IDOR).

---

## 2. Implemented Architecture & Security Controls

### 2.1 Role-Based Access Control (RBAC) Hierarchy
The system enforces a 5-tier role hierarchy:
1. **ADMIN (Level 5):** Global system administration, user management, and organization-wide oversight.
2. **LEAD_INVESTIGATOR (Level 4):** Case creation, assignment of investigators to cases, case closure/archival, and viewing user rosters.
3. **INVESTIGATOR (Level 3):** Standard forensic examiner. Full analysis, evidence ingestion, memory parsing, timeline building, and report generation on assigned cases.
4. **ANALYST (Level 2):** Read and correlate evidence on assigned cases; run analysis jobs and review ML predictions.
5. **VIEWER (Level 1):** Read-only access to assigned cases, evidence metadata, timelines, and pre-compiled reports. Cannot upload evidence, delete records, or rebuild timelines (returns HTTP 403).

### 2.2 Password Policy & Brute-Force Protection
- **Complexity Requirements:** Enforced via `validate_password_strength()`: minimum 8 characters, at least one uppercase letter, one lowercase letter, one numerical digit, and one special symbol (`[!@#$%^&*()_+\-=\[\]{};':\",.<>/?\\|`~]`).
- **Account Lockout:** Tracks consecutive failed login attempts in the database. Upon 5 consecutive failures, the account is automatically locked for 15 minutes (`locked_until = now_utc + timedelta(minutes=15)`). Any login attempt while locked returns `HTTP 403 Forbidden`.

### 2.3 Server-Side JWT Session Revocation
- Standard stateless JWTs cannot be revoked prior to expiration. ForensiX AI solves this by embedding a cryptographically secure 16-byte `jti` (JWT ID) in every token.
- **Logout Flow:** `POST /api/v1/auth/logout` extracts the token's `jti` and registers it in the `TokenBlacklist` table with an expiration timestamp.
- **Password Change Flow:** `POST /api/v1/auth/change-password` verifies current credentials, updates the PBKDF2 hash, and automatically blacklists the calling session's `jti`.
- **Validation:** Every authenticated request via `get_current_user` checks `TokenBlacklist`. If revoked, it immediately returns `HTTP 401 Unauthorized`.

### 2.4 Multi-Tenant Case Tenancy & IDOR Prevention
All case-scoped API endpoints now pass through `verify_case_access(case_id, db, current_user, required_permission)`:
- `ADMIN` and `LEAD_INVESTIGATOR` possess global case oversight.
- `INVESTIGATOR` and `ANALYST` can only access cases they personally created or cases where they are explicitly registered in `CaseMember`.
- `VIEWER` members receive read access; any write/mutation operation (rebuild timeline, delete evidence, upload file, generate artifact) raises `HTTP 403 Forbidden`.
- Any attempt by an unassigned investigator to query or manipulate a foreign case returns `HTTP 403 Forbidden`, neutralizing IDOR vulnerabilities across:
  - `cases.py` (case retrieval, modification, deletion, member assignment)
  - `evidence.py` (evidence upload, hash verification, download, deletion)
  - `reports.py` (PDF generation, summary, artifact storage)
  - `cloud.py` (CloudTrail/Azure log ingestion, cross-correlation)
  - `memory.py` (Volatility 3 dump analysis, process/network extraction)
  - `timeline.py` (timeline query, custom event creation, MACB resynchronization)
  - `anti_forensics.py` (anomaly scanning, indicator dismissal)
  - `deleted.py` (deleted file remnant analysis and carving)
  - `timestamps.py` (multi-source window reconstruction and consistency checks)

---

## 3. Database Schema Updates

### 3.1 Model Enhancements
- **`users` Table:**
  - `organization` (VARCHAR)
  - `profile_photo` (VARCHAR)
  - `account_status` (VARCHAR: `ACTIVE`, `SUSPENDED`, `LOCKED`)
  - `last_login` (DATETIME)
  - `failed_login_attempts` (INTEGER)
  - `locked_until` (DATETIME)
  - `preferences_json` (JSON / TEXT)
- **`cases` Table:**
  - `created_by_user_id` (VARCHAR(36), ForeignKey -> `users.id`)
  - `organization` (VARCHAR)
  - `priority` (VARCHAR: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`)
- **`token_blacklist` Table (New):**
  - `id` (VARCHAR(36), PK)
  - `token_jti` (VARCHAR(64), unique, indexed)
  - `user_id` (VARCHAR(36), ForeignKey -> `users.id`)
  - `revoked_at` (DATETIME)
  - `expires_at` (DATETIME, indexed)
- **`case_members` Table (New):**
  - `id` (VARCHAR(36), PK)
  - `case_id` (VARCHAR(36), ForeignKey -> `cases.id`)
  - `user_id` (VARCHAR(36), ForeignKey -> `users.id`)
  - `case_role` (VARCHAR: `LEAD`, `INVESTIGATOR`, `ANALYST`, `VIEWER`)
  - `assigned_at` (DATETIME)

### 3.2 Automated SQLite Column Migration
To maintain backwards compatibility and prevent data loss during continuous development and testing, `_auto_migrate_sqlite()` was integrated into `init_db()`. It inspects table metadata via SQLite PRAGMA and adds any missing columns dynamically.

---

## 4. Test Verification Summary

### 4.1 New RBAC & Tenancy Unit Tests (`backend/tests/test_auth_rbac.py`)
| Test Case | Description | Result |
| :--- | :--- | :--- |
| `test_password_strength_validator` | Rejects short/missing char passwords; accepts strong | **PASSED** |
| `test_auth_signup_enforces_password_policy` | Verifies signup API blocks weak passwords (422) | **PASSED** |
| `test_auth_login_and_logout_revocation` | Validates JWT JTI blacklisting on `/logout` (401) | **PASSED** |
| `test_auth_failed_login_lockout` | 5 failed logins triggers 15-min lockout (403) | **PASSED** |
| `test_change_password_revokes_active_session` | Password update changes hash and revokes old session | **PASSED** |
| `test_role_based_access_control_users_list` | `/auth/users` requires `LEAD_INVESTIGATOR` (Analyst 403) | **PASSED** |
| `test_case_tenancy_and_idor_prevention` | Case isolation, member assignment, and VIEWER read-only enforcement | **PASSED** |

### 4.2 Comprehensive Test Suite Results
```text
======================= 48 passed, 1 warning in 13.89s ========================
```
- **Backend Tests:** 48 passed / 48 total (100% success rate)
- **Frontend Build (`npm run build`):** Succeeded in 5.96s (0 errors)
- **Service Verification (`scripts/verify_services.py`):**
  - Root API: HTTP 200 `{'product': 'ForensiX AI', ...}`
  - Status API: HTTP 200 `{'status': 'ONLINE', 'database_connected': True}`

---

## 5. Next Steps

With the authentication, RBAC, and multi-tenant case tenancy foundation verified, the platform is ready to proceed to:
- **Phase C (Step 5): Chain of Custody & Evidence Provenance**
  - Formal ISO/IEC 27037 compliant Chain of Custody logging table.
  - Verification logging for every evidence access, hash audit, and export event.
  - Digital signatures / cryptographic sealing for case evidence records.
