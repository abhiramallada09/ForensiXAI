import os
from pathlib import Path
from typing import List, Union, Optional
from pydantic import AnyHttpUrl, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "ForensiX AI"
    APP_DESCRIPTION: str = "AI-Assisted Memory Forensics and Evidence Reconstruction Platform"
    ACADEMIC_TITLE: str = (
        "Memory Forensics for Volatile Data Analysis via Deep Learning-based "
        "Deleted File and Timestamp Reconstruction, Applied to Cloud Service "
        "Provider (SaaS/IaaS) Evidence Recovery"
    )
    APP_ENV: str = "development"
    APP_VERSION: str = "0.1.0"
    
    # Database
    DATABASE_URL: str = "sqlite:///./database.db"
    
    # MongoDB Database (Credentials & Identity Management)
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_URI: Optional[str] = None
    MONGODB_DB_NAME: str = "forensix_ai"
    MONGODB_ENABLED: bool = True
    
    # Storage Paths
    BASE_DIR: Path = Path(__file__).resolve().parent.parent.parent.parent
    UPLOAD_DIR: str = "./data/uploads"
    WORKING_DIR: str = "./data/working"
    REPORT_DIR: str = "./data/reports"
    MODEL_DIR: str = "./models"
    
    # Limits & Security
    MAX_UPLOAD_SIZE_MB: int = 2048
    SECRET_KEY: str = "forensix_development_secret_key_change_in_production"
    VOLATILITY_PATH: str = ""
    LOG_LEVEL: str = "INFO"
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("[") and v.endswith("]"):
                import json
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return []

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """
        Enforce that production deployment cannot silently run with
        insecure development defaults or weak secret keys.
        """
        if self.MONGODB_URI and (self.MONGODB_URL == "mongodb://localhost:27017" or not self.MONGODB_URL):
            self.MONGODB_URL = self.MONGODB_URI
        if self.APP_ENV.lower() == "production":
            default_key = "forensix_development_secret_key_change_in_production"
            if self.SECRET_KEY == default_key or len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "CRITICAL SECURITY CONFIGURATION ERROR: APP_ENV is set to 'production', "
                    "but SECRET_KEY is set to the default development secret or is under 32 characters. "
                    "Production deployments MUST configure a unique, cryptographically random SECRET_KEY >= 32 chars."
                )
        return self

    def resolved_upload_dir(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = self.BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    def resolved_working_dir(self) -> Path:
        p = Path(self.WORKING_DIR)
        if not p.is_absolute():
            p = self.BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    def resolved_report_dir(self) -> Path:
        p = Path(self.REPORT_DIR)
        if not p.is_absolute():
            p = self.BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p


settings = Settings()

