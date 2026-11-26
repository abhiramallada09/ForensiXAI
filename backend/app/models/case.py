import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class Case(Base):
    """
    Forensic Case model storing metadata and investigation tracking details.
    Statuses: New, Evidence Collected, Analyzing, Analysis Complete, Review Required, Archived
    """
    __tablename__ = "cases"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    case_number = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    investigator = Column(String(128), default="A. Abhiram", nullable=False)
    created_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    organization = Column(String(255), default="ForensiX Incident Response", nullable=False)
    priority = Column(String(32), default="Medium", nullable=False)  # Low, Medium, High, Critical
    status = Column(String(64), default="New", nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    creator = relationship("User", foreign_keys=[created_by_user_id])
    members = relationship("CaseMember", back_populates="case", cascade="all, delete-orphan")
    evidence_items = relationship("Evidence", back_populates="case", cascade="all, delete-orphan")
    timeline_events = relationship("TimelineEvent", back_populates="case", cascade="all, delete-orphan")
    findings = relationship("ForensicFinding", back_populates="case", cascade="all, delete-orphan")
    memory_analyses = relationship("MemoryAnalysisRecord", back_populates="case", cascade="all, delete-orphan")
    deleted_files = relationship("DeletedFileRecord", back_populates="case", cascade="all, delete-orphan")
    timestamp_reconstructions = relationship("TimestampReconstructionRecord", back_populates="case", cascade="all, delete-orphan")
    anti_forensic_indicators = relationship("AntiForensicIndicatorRecord", back_populates="case", cascade="all, delete-orphan")
    cloud_evidence = relationship("CloudEvidenceRecord", back_populates="case", cascade="all, delete-orphan")
    custody_logs = relationship("ChainOfCustodyLog", back_populates="case", cascade="all, delete-orphan")
    suspicions = relationship("SuspicionRecord", back_populates="case", cascade="all, delete-orphan")


class CaseMember(Base):
    """
    Association table defining explicit investigator tenancy and assignment
    for multi-user enterprise access control.
    """
    __tablename__ = "case_members"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String(36), ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    case_role = Column(String(64), default="INVESTIGATOR", nullable=False)  # LEAD, INVESTIGATOR, ANALYST, VIEWER
    assigned_at = Column(DateTime, default=utc_now, nullable=False)

    case = relationship("Case", back_populates="members")
    user = relationship("User")




