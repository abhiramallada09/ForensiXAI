import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship

from backend.app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


VALID_SUSPICION_TYPES = [
    "Timestamp Inconsistency",
    "Possible File Deletion",
    "Possible Log Tampering",
    "Unusual User Activity",
    "Suspicious Cloud Activity",
    "Metadata Inconsistency",
    "Hash Mismatch",
    "Missing Expected Evidence",
    "Other",
]

VALID_SUSPICION_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

VALID_SUSPICION_STATUSES = [
    "NEEDS REVIEW",
    "UNDER INVESTIGATION",
    "RESOLVED",
    "CONVERTED TO FINDING",
]


class SuspicionRecord(Base):
    """
    Analyst-controlled suspicion record flagged during active investigation.
    Maintains strict evidentiary separation from confirmed findings until
    validated through formal forensic analysis.
    """
    __tablename__ = "suspicion_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String(36), ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True)
    evidence_id = Column(String(36), ForeignKey("evidence.id", ondelete="SET NULL"), nullable=True, index=True)
    created_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    suspicion_type = Column(String(64), nullable=False)
    title = Column(String(255), nullable=False)
    analyst_note = Column(Text, nullable=False)
    severity = Column(String(32), default="MEDIUM", nullable=False)  # LOW, MEDIUM, HIGH, CRITICAL
    status = Column(String(32), default="NEEDS REVIEW", nullable=False)  # NEEDS REVIEW, UNDER INVESTIGATION, RESOLVED, CONVERTED TO FINDING
    flagged_by = Column(String(128), default="Analyst", nullable=False)
    related_evidence = Column(JSON, default=list)  # list of strings or evidence IDs
    converted_finding_id = Column(String(36), ForeignKey("forensic_findings.id", ondelete="SET NULL"), nullable=True)

    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    case = relationship("Case", back_populates="suspicions")
    evidence = relationship("Evidence")
    user = relationship("User")
    converted_finding = relationship("ForensicFinding")

    @property
    def suspicion_id(self) -> str:
        return f"SUS-{self.id[:8].upper()}"

    @property
    def description(self) -> str:
        return self.analyst_note

