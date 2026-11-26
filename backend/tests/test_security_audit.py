import os
import pytest
from pathlib import Path
from datetime import timedelta

from backend.app.core.config import Settings
from backend.app.core.security import (
    sanitize_filename,
    validate_safe_path,
    is_safe_subpath,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_sanitize_filename_normal():
    assert sanitize_filename("incident_memory.raw") == "incident_memory.raw"
    assert sanitize_filename("auth_audit.log") == "auth_audit.log"
    assert sanitize_filename("case-2026_sample.bin") == "case-2026_sample.bin"


def test_sanitize_filename_nested_and_traversal():
    # POSIX directory traversals
    assert sanitize_filename("../../etc/shadow") == "shadow"
    assert sanitize_filename("../../../var/log/syslog") == "syslog"
    assert sanitize_filename("nested/folder/deep/evidence.pcap") == "evidence.pcap"

    # Windows backslash directory traversals
    assert sanitize_filename("..\\..\\Windows\\System32\\cmd.exe") == "cmd.exe"
    assert sanitize_filename("C:\\Users\\Admin\\Desktop\\secrets.txt") == "secrets.txt"
    assert sanitize_filename("D:\\evidence\\subfolder\\dump.dmp") == "dump.dmp"


def test_sanitize_filename_url_and_double_encoding():
    # URL encoded '%2e%2e%2f' is '../'
    assert sanitize_filename("%2e%2e%2f%2e%2e%2fcredentials.json") == "credentials.json"
    assert sanitize_filename("%2e%2e%5c%2e%2e%5cconfig.sys") == "config.sys"
    # Double encoded
    assert sanitize_filename("%252e%252e%252fexploit.py") == "exploit.py"


def test_sanitize_filename_dots_and_empty():
    assert sanitize_filename("..") == "unnamed_evidence"
    assert sanitize_filename(".") == "unnamed_evidence"
    assert sanitize_filename("...") == "unnamed_evidence"
    assert sanitize_filename("") == "unnamed_evidence"
    assert sanitize_filename("   ") == "unnamed_evidence"


def test_sanitize_filename_alternate_data_stream():
    # NTFS Alternate Data Stream (ADS)
    assert sanitize_filename("payload.exe::$DATA") == "payload.exe"
    assert sanitize_filename("secret.txt:hidden_stream") == "secret.txt"


def test_sanitize_filename_windows_reserved_names():
    # Reserved DOS device names
    assert sanitize_filename("CON.txt") == "safe_CON.txt"
    assert sanitize_filename("prn") == "safe_prn"
    assert sanitize_filename("AUX.log") == "safe_AUX.log"
    assert sanitize_filename("NUL") == "safe_NUL"
    assert sanitize_filename("com1.dat") == "safe_com1.dat"
    assert sanitize_filename("lpt1.txt") == "safe_lpt1.txt"


def test_validate_safe_path(tmp_path):
    base_dir = tmp_path / "uploads"
    base_dir.mkdir(parents=True, exist_ok=True)

    # Valid subpaths
    safe_file = base_dir / "case_01_evidence.raw"
    safe_file.touch()
    assert validate_safe_path(safe_file, base_dir) == safe_file.resolve()

    safe_nested = base_dir / "sub" / "evidence.log"
    assert validate_safe_path(safe_nested, base_dir) == safe_nested.resolve()
    assert is_safe_subpath(safe_nested, base_dir) is True

    # Path traversal outside base
    traversal_path = base_dir / ".." / "evil.txt"
    with pytest.raises(ValueError, match="Path traversal detected"):
        validate_safe_path(traversal_path, base_dir)

    assert is_safe_subpath(traversal_path, base_dir) is False

    # Absolute path elsewhere
    outside_path = Path("C:/Windows/System32/calc.exe") if os.name == "nt" else Path("/bin/sh")
    with pytest.raises(ValueError, match="Path traversal detected"):
        validate_safe_path(outside_path, base_dir)


def test_production_secret_key_enforcement():
    # 1. In development, default secret key is allowed
    dev_settings = Settings(
        APP_ENV="development",
        SECRET_KEY="forensix_development_secret_key_change_in_production"
    )
    assert dev_settings.SECRET_KEY == "forensix_development_secret_key_change_in_production"

    # 2. In production, default secret key MUST raise ValueError
    with pytest.raises(ValueError, match="CRITICAL SECURITY CONFIGURATION ERROR"):
        Settings(
            APP_ENV="production",
            SECRET_KEY="forensix_development_secret_key_change_in_production"
        )

    # 3. In production, short key (< 32 chars) MUST raise ValueError
    with pytest.raises(ValueError, match="CRITICAL SECURITY CONFIGURATION ERROR"):
        Settings(
            APP_ENV="production",
            SECRET_KEY="too_short_key"
        )

    # 4. In production, strong 32+ char key is accepted
    prod_strong = Settings(
        APP_ENV="production",
        SECRET_KEY="e8f4c2b9a710385df09123456789abcdef0123456789abcdef0123456789"
    )
    assert prod_strong.APP_ENV == "production"


def test_jwt_tampering_and_expiration():
    payload = {"sub": "user-uuid-1234", "username": "analyst1"}
    token = create_access_token(payload, expires_delta=timedelta(hours=1))
    assert token is not None

    # Valid token decodes correctly
    decoded = decode_access_token(token)
    assert decoded is not None
    assert decoded["sub"] == "user-uuid-1234"
    assert decoded["username"] == "analyst1"

    # Tampered signature
    tampered_token = token[:-5] + "AAAAA"
    assert decode_access_token(tampered_token) is None

    # Expired token
    expired_token = create_access_token(payload, expires_delta=timedelta(seconds=-10))
    assert decode_access_token(expired_token) is None

    # Malformed token string
    assert decode_access_token("not.a.valid.jwt.token") is None
    assert decode_access_token("") is None


def test_password_hashing_security():
    pwd = "InvestigatorSecretPassword2026!"
    hashed = hash_password(pwd)

    # Verify constant-time comparison
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False
    assert verify_password("", hashed) is False

    # Verify salt uniqueness: two hashes of the same password are never identical
    hashed2 = hash_password(pwd)
    assert hashed != hashed2
