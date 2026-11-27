from typing import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from backend.app.core.config import settings

# Handle SQLite vs PostgreSQL connection configurations
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """Dependency that yields a database session and safely closes it upon exit."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _auto_migrate_sqlite(engine) -> None:
    """Safely adds missing columns to existing SQLite tables without dropping data."""
    if not str(engine.url).startswith("sqlite"):
        return
    try:
        with engine.connect() as conn:
            # Check users table
            existing_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
            if existing_cols:
                user_cols_to_add = [
                    ("organization", "VARCHAR(255) DEFAULT 'ForensiX Incident Response'"),
                    ("profile_photo", "VARCHAR(512)"),
                    ("account_status", "VARCHAR(32) DEFAULT 'ACTIVE'"),
                    ("last_login", "DATETIME"),
                    ("failed_login_attempts", "INTEGER DEFAULT 0"),
                    ("locked_until", "DATETIME"),
                    ("preferences_json", "TEXT"),
                ]
                for col_name, col_def in user_cols_to_add:
                    if col_name not in existing_cols:
                        conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}"))

            # Check cases table
            existing_case_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(cases)"))}
            if existing_case_cols:
                case_cols_to_add = [
                    ("created_by_user_id", "VARCHAR(36)"),
                    ("organization", "VARCHAR(255) DEFAULT 'ForensiX Incident Response'"),
                    ("priority", "VARCHAR(32) DEFAULT 'MEDIUM'"),
                ]
                for col_name, col_def in case_cols_to_add:
                    if col_name not in existing_case_cols:
                        conn.execute(text(f"ALTER TABLE cases ADD COLUMN {col_name} {col_def}"))
            conn.commit()
    except Exception:
        pass


def init_db() -> None:
    """Initialize database tables and seed baseline admin/investigator accounts."""
    # Ensure tables are registered
    import backend.app.models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _auto_migrate_sqlite(engine)

    from backend.app.models.user import User
    from backend.app.core.security import hash_password

    db = SessionLocal()
    try:
        from sqlalchemy import or_
        seed_accounts = [
            {
                "email": "lead.examiner@forensix.internal",
                "username": "lead_examiner",
                "password": "AdminForensix2026!",
                "full_name": "Lead Forensic Examiner",
                "role": "LEAD_INVESTIGATOR",
            },
            {
                "email": "investigator@forensix.ai",
                "username": "abhiram",
                "password": "Password123!",
                "full_name": "A. Abhiram",
                "role": "Lead Forensic Examiner",
            },
            {
                "email": "analyst@forensix.ai",
                "username": "analyst",
                "password": "Password123!",
                "full_name": "DFIR Analyst",
                "role": "Cybersecurity Analyst",
            },
        ]
        for acc in seed_accounts:
            existing = db.query(User).filter(
                or_(User.email == acc["email"], User.username == acc["username"])
            ).first()
            if not existing:
                new_u = User(
                    email=acc["email"],
                    username=acc["username"],
                    hashed_password=hash_password(acc["password"]),
                    full_name=acc["full_name"],
                    role=acc["role"],
                    is_active=True,
                    account_status="ACTIVE",
                    failed_login_attempts=0,
                )
                db.add(new_u)
            else:
                # Ensure account is active, unlocked, and default credentials are synchronized
                existing.hashed_password = hash_password(acc["password"])
                existing.is_active = True
                existing.account_status = "ACTIVE"
                existing.failed_login_attempts = 0
                existing.locked_until = None
        db.commit()

        # Synchronize active investigator accounts and indexes to MongoDB Atlas
        try:
            from backend.app.core.mongodb import sync_sqlite_users_to_mongo
            sync_sqlite_users_to_mongo(db)
        except Exception:
            pass

        # Do NOT auto-seed synthetic cases into production/investigation mode
        # The user creates real cases and ingests authorized evidence directly.
    except Exception:
        db.rollback()
    finally:
        db.close()

