import enum
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, Integer, JSON
from backend.app.core.database import Base


class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    LEAD_INVESTIGATOR = "LEAD_INVESTIGATOR"
    INVESTIGATOR = "INVESTIGATOR"
    ANALYST = "ANALYST"
    VIEWER = "VIEWER"


ROLE_HIERARCHY = {
    UserRole.ADMIN: 5,
    UserRole.LEAD_INVESTIGATOR: 4,
    UserRole.INVESTIGATOR: 3,
    UserRole.ANALYST: 2,
    UserRole.VIEWER: 1,
}


def normalize_role(role_str: str) -> UserRole:
    """Normalize freeform or legacy role strings to standardized UserRole enum."""
    if not role_str:
        return UserRole.ANALYST
    r = role_str.strip().upper().replace(" ", "_")
    if r in UserRole.__members__:
        return UserRole[r]
    if "ADMIN" in r:
        return UserRole.ADMIN
    if "LEAD" in r:
        return UserRole.LEAD_INVESTIGATOR
    if "VIEW" in r or "READ" in r:
        return UserRole.VIEWER
    if "ANALYST" in r:
        return UserRole.ANALYST
    return UserRole.INVESTIGATOR


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()), index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=True, default="Forensic Investigator")
    role = Column(String(64), nullable=False, default=UserRole.LEAD_INVESTIGATOR.value)
    organization = Column(String(255), nullable=False, default="ForensiX Incident Response")
    profile_photo = Column(String(512), nullable=True)
    account_status = Column(String(32), nullable=False, default="ACTIVE")  # ACTIVE, SUSPENDED, LOCKED
    is_active = Column(Boolean, default=True, nullable=False)
    last_login = Column(DateTime(timezone=True), nullable=True)
    failed_login_attempts = Column(Integer, default=0, nullable=False)
    locked_until = Column(DateTime(timezone=True), nullable=True)
    preferences_json = Column(JSON, default=dict, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    def __repr__(self):
        return f"<User {self.username} ({self.email}) - {self.role}>"


class TokenBlacklist(Base):
    """
    Stores revoked JWT IDs (jti) upon investigator logout or password change
    to enforce immediate server-side session termination.
    """
    __tablename__ = "token_blacklist"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    token_jti = Column(String(64), unique=True, index=True, nullable=False)
    user_id = Column(String(36), nullable=True, index=True)
    revoked_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)


