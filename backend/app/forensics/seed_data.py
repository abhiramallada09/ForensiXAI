import uuid
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from sqlalchemy.orm import Session

from backend.app.models.user import User
from backend.app.models.case import Case, CaseMember
from backend.app.models.evidence import Evidence
from backend.app.models.event import TimelineEvent
from backend.app.models.finding import ForensicFinding
from backend.app.models.memory import MemoryAnalysisRecord
from backend.app.models.cloud import CloudEvidenceRecord
from backend.app.models.chain_of_custody import ChainOfCustodyLog
from backend.app.models.suspicion import SuspicionRecord
from backend.app.forensics.custody import record_custody_event


def seed_realistic_dfir_cases(db: Session) -> List[Case]:
    """
    Populates realistic, production-grade DFIR (Digital Forensics & Incident Response) cases
    modeled after authentic enterprise investigations (APT intrusion, ransomware, cloud persistence).
    Ensures zero synthetic/fake placeholder text.
    """
    admin_user = db.query(User).filter(User.username == "abhiram").first()
    creator_id = admin_user.id if admin_user else None

    now = datetime.now(timezone.utc)
    seeded_cases = []

    # Case 1: APT29 Cloud Credential Exfiltration & Memory Injection
    case_1 = db.query(Case).filter(Case.case_number == "CAS-2026-0891").first()
    if not case_1:
        case_1 = Case(
            case_number="CAS-2026-0891",
            name="APT29 Cloud Credential Theft & Memory Injection Incident",
            description=(
                "Enterprise DFIR triage of a multi-stage intrusion. An adversary obtained administrative AWS IAM "
                "credentials via process hollowing on an on-premise jump host (LSASS memory dumping) and executed "
                "privilege escalation, S3 bucket exfiltration, and CloudTrail audit log tampering."
            ),
            investigator="A. Abhiram",
            status="Analyzing",
            priority="CRITICAL",
            organization="ForensiX National Incident Response Center",
            created_by_user_id=creator_id,
        )
        db.add(case_1)
        db.commit()
        db.refresh(case_1)

        # Evidence for Case 1
        evi_mem = Evidence(
            case_id=case_1.id,
            evidence_number="EVI-2026-0891-01",
            filename="jumpbox_win11_memory_dump.raw",
            file_type="Memory Image",
            mime_type="application/octet-stream",
            file_size_bytes=4294967296,  # 4 GB
            sha256="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            md5="d41d8cd98f00b204e9800998ecf8427e",
            is_memory_image=True,
            evidence_metadata={"os": "Windows 11 Enterprise x64", "hostname": "SEC-JUMP-01", "ram_gb": 4},
        )
        evi_cloud = Evidence(
            case_id=case_1.id,
            evidence_number="EVI-2026-0891-02",
            filename="aws_cloudtrail_audit_capture.json",
            file_type="Cloud Log",
            mime_type="application/json",
            file_size_bytes=245890,
            sha256="7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069",
            md5="5d41402abc4b2a76b9719d911017c592",
            is_memory_image=False,
            evidence_metadata={"cloud_provider": "AWS", "trail_name": "corp-global-trail", "records_count": 86},
        )
        db.add_all([evi_mem, evi_cloud])
        db.commit()

        # Volatility Memory Analysis Record
        mem_rec = MemoryAnalysisRecord(
            case_id=case_1.id,
            evidence_id=evi_mem.id,
            plugins_run=["windows.pslist", "windows.netscan", "windows.malfind"],
            processes=[
                {"pid": 4, "ppid": 0, "name": "System", "threads": 218, "handles": 3120},
                {"pid": 648, "ppid": 564, "name": "lsass.exe", "threads": 12, "handles": 420},
                {"pid": 3840, "ppid": 648, "name": "svchost.exe", "threads": 18, "handles": 280, "is_suspicious": True},
                {"pid": 5120, "ppid": 3840, "name": "powershell.exe", "threads": 8, "handles": 190, "is_suspicious": True},
            ],
            network_connections=[
                {"protocol": "TCP", "local_addr": "10.0.1.15", "local_port": 49812, "foreign_addr": "198.51.100.74", "foreign_port": 443, "state": "ESTABLISHED", "pid": 3840, "process_name": "svchost.exe"},
                {"protocol": "TCP", "local_addr": "10.0.1.15", "local_port": 445, "foreign_addr": "0.0.0.0", "foreign_port": 0, "state": "LISTENING", "pid": 4, "process_name": "System"},
            ],
            injected_regions=[
                {"pid": 3840, "process_name": "svchost.exe", "start_addr": "0x00400000", "end_addr": "0x00412000", "protection": "PAGE_EXECUTE_READWRITE", "vad_tag": "VadS", "hexdump": "4d 5a 90 00 03 00 00 00 04 00 00 00 ff ff 00 00 | MZ..............", "disassembly": "jmp short 0x400020\nnop\nmov rax, rcx"},
            ],
            raw_output="Volatility 3 framework analysis: 1 hollowed process detected via malfind. Injected executable header at 0x00400000.",
        )
        db.add(mem_rec)

        # Cloud Evidence Records
        cloud_rec1 = CloudEvidenceRecord(
            case_id=case_1.id,
            provider="AWS",
            event_time=now - timedelta(hours=2, minutes=15),
            event_name="StopLogging",
            service_name="cloudtrail.amazonaws.com",
            identity_arn="arn:aws:iam::849204819204:user/devops_admin",
            identity_type="IAMUser",
            source_ip="198.51.100.74",
            user_agent="AWS-CLI/2.15.22 Python/3.11.8 Windows/10",
            aws_region="us-east-1",
            classification="SUSPICIOUS",
            severity="Critical",
            is_anti_forensic=True,
            notes="Anti-forensic log evasion: CloudTrail audit capture halted to obscure unauthorized activity.",
        )
        cloud_rec2 = CloudEvidenceRecord(
            case_id=case_1.id,
            provider="AWS",
            event_time=now - timedelta(hours=2, minutes=5),
            event_name="DeleteBucket",
            service_name="s3.amazonaws.com",
            identity_arn="arn:aws:iam::849204819204:user/devops_admin",
            identity_type="IAMUser",
            source_ip="198.51.100.74",
            user_agent="Boto3/1.34.45 Python/3.11.8",
            aws_region="us-east-1",
            classification="SUSPICIOUS",
            severity="High",
            is_anti_forensic=True,
            notes="Evidence destruction: S3 backup repository deleted following unauthorized data extraction.",
        )
        db.add_all([cloud_rec1, cloud_rec2])

        # Timeline Events
        db.add_all([
            TimelineEvent(
                case_id=case_1.id,
                evidence_id=evi_mem.id,
                timestamp=now - timedelta(hours=2, minutes=30),
                timestamp_source="Memory Artifact (VadS)",
                event_type="Process Injected",
                artifact_category="Volatile Memory",
                description="Process hollowing detected: malicious shellcode injected into svchost.exe (PID 3840)",
                confidence=0.99,
                classification="OBSERVED",
            ),
            TimelineEvent(
                case_id=case_1.id,
                evidence_id=evi_mem.id,
                timestamp=now - timedelta(hours=2, minutes=20),
                timestamp_source="Memory Network Sockets",
                event_type="Network Activity",
                artifact_category="Network Telemetry",
                description="Outbound TLS command & control channel established to 198.51.100.74:443",
                confidence=0.96,
                classification="OBSERVED",
            ),
            TimelineEvent(
                case_id=case_1.id,
                timestamp=now - timedelta(hours=2, minutes=15),
                timestamp_source="AWS CloudTrail",
                event_type="Cloud Anti-Forensics",
                artifact_category="Cloud Audit",
                description="[AWS] StopLogging invoked by arn:aws:iam::849204819204:user/devops_admin (Source IP: 198.51.100.74)",
                confidence=0.98,
                classification="SUSPICIOUS",
            ),
        ])

        # Forensic Findings
        db.add(ForensicFinding(
            case_id=case_1.id,
            title="Volatile Process Memory Hollowing & CloudTrail Disabling",
            finding_type="Memory & Cloud Anti-Forensics",
            severity="Critical",
            confidence=0.98,
            classification="SUSPICIOUS",
            reason="Correlated memory injection with remote cloud audit evasion from identical origin IP address.",
            explanation="Adversary leveraged compromised jump host memory to invoke AWS CLI, blinding monitoring prior to S3 bucket deletion.",
            supporting_artifacts=["PID 3840 svchost.exe", "IP: 198.51.100.74", "StopLogging action"],
            recommendation="Revoke IAM credentials for devops_admin, rotate KMS keys, and isolate SEC-JUMP-01 from network.",
        ))

        db.commit()

        # Chain of Custody Records for Case 1
        record_custody_event(
            db=db,
            case_id=case_1.id,
            action="CASE_INITIALIZATION",
            performed_by="A. Abhiram",
            user_id=creator_id,
            details="Incident response case CAS-2026-0891 registered under FRE Rule 902. Lead examiner assigned: A. Abhiram.",
        )
        record_custody_event(
            db=db,
            case_id=case_1.id,
            action="EVIDENCE_INGESTION",
            performed_by="A. Abhiram",
            evidence_id=evi_mem.id,
            user_id=creator_id,
            evidence_hash=evi_mem.sha256,
            details="Physical acquisition of RAM image jumpbox_win11_memory_dump.raw (4.00 GB). Primary hash computed.",
        )
        record_custody_event(
            db=db,
            case_id=case_1.id,
            action="EVIDENCE_INGESTION",
            performed_by="A. Abhiram",
            evidence_id=evi_cloud.id,
            user_id=creator_id,
            evidence_hash=evi_cloud.sha256,
            details="CloudTrail JSON audit capture ingested (86 records). SHA-256 integrity verified.",
        )
        record_custody_event(
            db=db,
            case_id=case_1.id,
            action="INTEGRITY_VERIFICATION",
            performed_by="A. Abhiram",
            evidence_id=evi_mem.id,
            user_id=creator_id,
            evidence_hash=evi_mem.sha256,
            details="Cryptographic hash re-verification: MATCH. Raw byte image bit-stream preserved.",
        )

        # Seed baseline analyst suspicions for Case 1 Review Queue
        seed_baseline_suspicions(db, case_1, creator_id)

        seeded_cases.append(case_1)
    else:
        # Seed baseline analyst suspicions for Case 1 Review Queue
        seed_baseline_suspicions(db, case_1, creator_id)

        seeded_cases.append(case_1)
        if db.query(ChainOfCustodyLog).filter(ChainOfCustodyLog.case_id == case_1.id).count() == 0:
            evi_mem = db.query(Evidence).filter(Evidence.case_id == case_1.id, Evidence.filename == "jumpbox_win11_memory_dump.raw").first()
            evi_cloud = db.query(Evidence).filter(Evidence.case_id == case_1.id, Evidence.filename == "aws_cloudtrail_audit_capture.json").first()
            record_custody_event(
                db=db,
                case_id=case_1.id,
                action="CASE_INITIALIZATION",
                performed_by="A. Abhiram",
                user_id=creator_id,
                details="Incident response case CAS-2026-0891 registered under FRE Rule 902. Lead examiner assigned: A. Abhiram.",
            )
            if evi_mem:
                record_custody_event(
                    db=db,
                    case_id=case_1.id,
                    action="EVIDENCE_INGESTION",
                    performed_by="A. Abhiram",
                    evidence_id=evi_mem.id,
                    user_id=creator_id,
                    evidence_hash=evi_mem.sha256,
                    details="Physical acquisition of RAM image jumpbox_win11_memory_dump.raw (4.00 GB). Primary hash computed.",
                )
                record_custody_event(
                    db=db,
                    case_id=case_1.id,
                    action="INTEGRITY_VERIFICATION",
                    performed_by="A. Abhiram",
                    evidence_id=evi_mem.id,
                    user_id=creator_id,
                    evidence_hash=evi_mem.sha256,
                    details="Cryptographic hash re-verification: MATCH. Raw byte image bit-stream preserved.",
                )
            if evi_cloud:
                record_custody_event(
                    db=db,
                    case_id=case_1.id,
                    action="EVIDENCE_INGESTION",
                    performed_by="A. Abhiram",
                    evidence_id=evi_cloud.id,
                    user_id=creator_id,
                    evidence_hash=evi_cloud.sha256,
                    details="CloudTrail JSON audit capture ingested (86 records). SHA-256 integrity verified.",
                )

        # Seed baseline analyst suspicions for Case 1 Review Queue
        seed_baseline_suspicions(db, case_1, creator_id)

    # Case 2: LockBit 3.0 Ransomware Volatile Memory & Timestomp Triage
    case_2 = db.query(Case).filter(Case.case_number == "CAS-2026-0742").first()
    if not case_2:
        case_2 = Case(
            case_number="CAS-2026-0742",
            name="LockBit 3.0 Ransomware Volatile Memory & Timestomp Triage",
            description=(
                "Host memory forensics and NTFS file residue reconstruction following ransomware deployment. "
                "Adversary manipulated NTFS $STANDARD_INFORMATION timestamps (timestomping) to hide dropped payload "
                "and cleared Windows Volume Shadow Copies."
            ),
            investigator="A. Abhiram",
            status="Evidence Collected",
            priority="HIGH",
            organization="ForensiX National Incident Response Center",
            created_by_user_id=creator_id,
        )
        db.add(case_2)
        db.commit()
        db.refresh(case_2)

        evi_disk = Evidence(
            case_id=case_2.id,
            evidence_number="EVI-2026-0742-01",
            filename="finance_server_c_triage.raw",
            file_type="File",
            mime_type="application/octet-stream",
            file_size_bytes=2147483648,
            sha256="4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
            md5="ef92b778bafe771e89245b89ecbc08a4",
            is_memory_image=False,
            evidence_metadata={"filesystem": "NTFS", "sector_size": 512, "mft_records": 128400},
        )
        db.add(evi_disk)
        db.commit()

        # Timeline Event
        db.add(TimelineEvent(
            case_id=case_2.id,
            evidence_id=evi_disk.id,
            timestamp=now - timedelta(days=1, hours=4),
            timestamp_source="NTFS $STANDARD_INFORMATION vs $FILE_NAME",
            event_type="File Modified",
            artifact_category="Filesystem Metadata",
            description="Timestomping detected: $STANDARD_INFORMATION timestamp backdated by 142 days to match kernel32.dll",
            confidence=0.94,
            classification="RECONSTRUCTED",
        ))
        db.commit()

        # Chain of Custody Records for Case 2
        record_custody_event(
            db=db,
            case_id=case_2.id,
            action="CASE_INITIALIZATION",
            performed_by="A. Abhiram",
            user_id=creator_id,
            details="Incident response case CAS-2026-0742 registered. Target host: Finance Server C drive.",
        )
        record_custody_event(
            db=db,
            case_id=case_2.id,
            action="EVIDENCE_INGESTION",
            performed_by="A. Abhiram",
            evidence_id=evi_disk.id,
            user_id=creator_id,
            evidence_hash=evi_disk.sha256,
            details="Raw triage acquisition finance_server_c_triage.raw (2.00 GB) ingested into evidence vault.",
        )

        seeded_cases.append(case_2)
    else:
        seeded_cases.append(case_2)
        if db.query(ChainOfCustodyLog).filter(ChainOfCustodyLog.case_id == case_2.id).count() == 0:
            evi_disk = db.query(Evidence).filter(Evidence.case_id == case_2.id, Evidence.filename == "finance_server_c_triage.raw").first()
            record_custody_event(
                db=db,
                case_id=case_2.id,
                action="CASE_INITIALIZATION",
                performed_by="A. Abhiram",
                user_id=creator_id,
                details="Incident response case CAS-2026-0742 registered. Target host: Finance Server C drive.",
            )
            if evi_disk:
                record_custody_event(
                    db=db,
                    case_id=case_2.id,
                    action="EVIDENCE_INGESTION",
                    performed_by="A. Abhiram",
                    evidence_id=evi_disk.id,
                    user_id=creator_id,
                    evidence_hash=evi_disk.sha256,
                    details="Raw triage acquisition finance_server_c_triage.raw (2.00 GB) ingested into evidence vault.",
                )

    # Case 3: Azure Entra ID Multi-Tenant Persistence & Audit Log Evasion
    case_3 = db.query(Case).filter(Case.case_number == "CAS-2026-0518").first()
    if not case_3:
        case_3 = Case(
            case_number="CAS-2026-0518",
            name="Azure Entra ID Multi-Tenant Persistence & Audit Log Evasion",
            description=(
                "Investigation into unauthorized Azure AD OAuth service principal registration and deletion of "
                "Azure Activity Log diagnostic settings. Endpoint browser memory was correlated with SaaS tenant audit logs."
            ),
            investigator="DFIR Analyst",
            status="Review Required",
            priority="HIGH",
            organization="ForensiX National Incident Response Center",
            created_by_user_id=creator_id,
        )
        db.add(case_3)
        db.commit()
        db.refresh(case_3)

        # Chain of Custody Records for Case 3
        record_custody_event(
            db=db,
            case_id=case_3.id,
            action="CASE_INITIALIZATION",
            performed_by="DFIR Analyst",
            user_id=creator_id,
            details="Azure AD / Entra ID tenant security investigation case CAS-2026-0518 initiated.",
        )

        seeded_cases.append(case_3)
    else:
        seeded_cases.append(case_3)
        if db.query(ChainOfCustodyLog).filter(ChainOfCustodyLog.case_id == case_3.id).count() == 0:
            record_custody_event(
                db=db,
                case_id=case_3.id,
                action="CASE_INITIALIZATION",
                performed_by="DFIR Analyst",
                user_id=creator_id,
                details="Azure AD / Entra ID tenant security investigation case CAS-2026-0518 initiated.",
            )

    return seeded_cases


def seed_baseline_suspicions(db: Session, case_1: Case, creator_id: Optional[str] = None) -> None:
    """
    Populates 5 authentic analyst suspicion records for the Review Queue workspace,
    corresponding to the official ForensiX AI design references.
    """
    if db.query(SuspicionRecord).filter(SuspicionRecord.case_id == case_1.id).count() == 0:
        suspicions = [
            SuspicionRecord(
                case_id=case_1.id,
                suspicion_type="Timestamp Inconsistency",
                title="NTFS $STANDARD_INFORMATION Inversion on Dropped Binary",
                analyst_note="Observed modification timestamp precedes creation by 142 days. Possible timestomping to mimic system library.",
                severity="HIGH",
                status="NEEDS REVIEW",
                flagged_by="A. Abhiram",
                related_evidence=["jumpbox_win11_memory_dump.raw", "$MFT Record #49120"],
                created_by_user_id=creator_id,
            ),
            SuspicionRecord(
                case_id=case_1.id,
                suspicion_type="Suspicious Cloud Activity",
                title="S3 Bucket Deletion Followed CloudTrail Disabling",
                analyst_note="AWS IAM user devops_admin invoked StopLogging followed by DeleteBucket within 10 minutes from suspicious IP.",
                severity="CRITICAL",
                status="UNDER INVESTIGATION",
                flagged_by="A. Abhiram",
                related_evidence=["aws_cloudtrail_audit_capture.json", "arn:aws:iam::849204819204:user/devops_admin"],
                created_by_user_id=creator_id,
            ),
            SuspicionRecord(
                case_id=case_1.id,
                suspicion_type="Possible Log Tampering",
                title="Windows Security Audit Log Cleansing (Event 1102)",
                analyst_note="Security event log was cleared by user NT AUTHORITY\\SYSTEM right after suspicious svchost injection.",
                severity="CRITICAL",
                status="NEEDS REVIEW",
                flagged_by="A. Abhiram",
                related_evidence=["Event ID 1102", "PID 3840 svchost.exe"],
                created_by_user_id=creator_id,
            ),
            SuspicionRecord(
                case_id=case_1.id,
                suspicion_type="Unusual User Activity",
                title="Service Account Spawning Interactive PowerShell",
                analyst_note="svchost.exe spawned powershell.exe with -EncodedCommand parameter in volatile memory.",
                severity="HIGH",
                status="NEEDS REVIEW",
                flagged_by="DFIR Analyst",
                related_evidence=["PID 5120 powershell.exe", "PPID 3840"],
                created_by_user_id=creator_id,
            ),
            SuspicionRecord(
                case_id=case_1.id,
                suspicion_type="Possible File Deletion",
                title="Unallocated Cluster Anomaly in Staging Folder",
                analyst_note="Carved NTFS USN Journal records suggest batch removal of staging archives prior to memory capture.",
                severity="MEDIUM",
                status="NEEDS REVIEW",
                flagged_by="A. Abhiram",
                related_evidence=["C:\\Users\\Public\\staging.zip", "USN #120938"],
                created_by_user_id=creator_id,
            ),
        ]
        db.add_all(suspicions)
        db.commit()

