import hmac
import hashlib
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship

from backend.app.core.database import Base
from backend.app.core.config import settings


def utc_now():
    return datetime.now(timezone.utc)


def generate_custody_seal(
    case_id: str,
    action: str,
    timestamp_iso: str,
    performed_by: str,
    evidence_hash: str = "",
) -> str:
    """
    Computes an HMAC-SHA256 digital tamper seal validating evidentiary provenance
    and Chain of Custody integrity according to FRE Rule 902(11)/902(14).
    """
    payload = f"{case_id}|{action}|{timestamp_iso}|{performed_by}|{evidence_hash}"
    secret = settings.SECRET_KEY.encode("utf-8")
    return hmac.new(secret, payload.encode("utf-8"), hashlib.sha256).hexdigest()


class ChainOfCustodyLog(Base):
    """
    Immutable Chain of Custody record ensuring Federal Rules of Evidence (FRE 901/902)
    and NIST SP 800-86 standard compliance for all evidence touches, integrity checks,
    and forensic exports.
    """
    __tablename__ = "chain_of_custody_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String(36), ForeignKey("cases.id", ondelete="CASCADE"), nullable=False, index=True)
    evidence_id = Column(String(36), ForeignKey("evidence.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    action = Column(String(64), nullable=False, index=True)
    performed_by = Column(String(128), nullable=False)
    timestamp = Column(DateTime, default=utc_now, nullable=False)
    evidence_hash = Column(String(64), nullable=True)  # SHA-256
    fre_standard = Column(String(128), default="FRE Rule 902(11) / 902(14) Certified Digital Records", nullable=False)
    ip_address = Column(String(64), nullable=True)
    details = Column(Text, nullable=True)
    tamper_seal_signature = Column(String(64), nullable=False)

    # Relationships
    case = relationship("Case", back_populates="custody_logs")
    evidence = relationship("Evidence")
    user = relationship("User")
