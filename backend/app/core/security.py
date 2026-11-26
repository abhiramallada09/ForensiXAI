import hashlib
import os
import re
import secrets
import urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Union, Optional, Dict, Any
import jwt

from backend.app.core.config import settings

# Windows reserved DOS device names (case-insensitive)
WINDOWS_RESERVED_NAMES = {
    "CON", "PRN", "AUX", "NUL",
    "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
    "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
}


def calculate_sha256(filepath: Union[str, Path]) -> str:
    """Calculate SHA-256 hash of a file efficiently using chunk streaming."""
    sha256 = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            sha256.update(chunk)
    return sha256.hexdigest()


def validate_safe_path(target_path: Union[str, Path], base_dir: Union[str, Path]) -> Path:
    """
    Validates that target_path strictly resolves within base_dir.
    Raises ValueError if path escapes base_dir.
    Returns canonical resolved Path.
    """
    resolved_base = Path(base_dir).resolve()
    resolved_target = Path(target_path).resolve()

    if not resolved_target.is_relative_to(resolved_base):
        raise ValueError(
            f"Path traversal detected: '{target_path}' attempts to escape base directory '{base_dir}'."
        )
    return resolved_target


def is_safe_subpath(target_path: Union[str, Path], base_dir: Union[str, Path]) -> bool:
    """Check if target_path strictly resides within base_dir."""
    try:
        validate_safe_path(target_path, base_dir)
        return True
    except (ValueError, RuntimeError):
        return False


def sanitize_filename(filename: str) -> str:
    """
    Sanitize input filename to avoid directory traversal, dangerous characters,
    null bytes, alternate data streams, or reserved Windows device names.
    Preserves valid basename and extension.
    """
    if not filename:
        return "unnamed_evidence"

    # 1. Null byte and control character removal
    filename = filename.replace("\x00", "").strip()

    # 2. Decode URL encoding up to 3 times to neutralize double/triple encoding (%2e%2e%2f)
    for _ in range(3):
        decoded = urllib.parse.unquote(filename)
        if decoded == filename:
            break
        filename = decoded

    # 3. Extract final path segment handling both POSIX (/) and Windows (\) separators
    segments = [s for s in re.split(r"[/\\]+", filename) if s]
    filename = segments[-1] if segments else "unnamed_evidence"

    # 4. Strip NTFS Alternate Data Stream (ADS) suffix (e.g. file.exe::$DATA)
    if ":" in filename:
        filename = filename.split(":", 1)[0]

    # 5. Remove any characters other than alphanumeric, dots, underscores, and hyphens
    sanitized = re.sub(r"[^\w\.\-]", "_", filename)

    # 6. Neutralize dot-only references ('.', '..', '...', etc.)
    if re.fullmatch(r"\.+", sanitized) or not sanitized:
        return "unnamed_evidence"

    # 7. Strip leading dots to prevent hidden files on POSIX or traversal prefixes
    sanitized = sanitized.lstrip(".")

    # 8. Check Windows reserved device names (CON, PRN, AUX, NUL, COM1-9, LPT1-9)
    stem = sanitized.split(".")[0].upper()
    if stem in WINDOWS_RESERVED_NAMES:
        sanitized = f"safe_{sanitized}"

    # 9. Enforce maximum length
    if len(sanitized) > 255:
        ext = Path(sanitized).suffix[:16]
        sanitized = f"{sanitized[:230]}_{secrets.token_hex(4)}{ext}"

    return sanitized or "unnamed_evidence"


def hash_password(password: str) -> str:
    """Hash password securely using PBKDF2 with SHA-256 and unique 16-byte salt."""
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000)
    return f"{salt}:{key.hex()}"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify plain password against PBKDF2 hash using constant-time comparison."""
    try:
        salt, key_hex = hashed_password.split(":")
        check_key = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt.encode("utf-8"), 100000)
        return secrets.compare_digest(check_key.hex(), key_hex)
    except Exception:
        return False


def validate_password_strength(password: str) -> tuple[bool, str]:
    """
    Validate password meets enterprise forensic access policy:
    - Minimum 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit
    - At least one special character
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter."
    if not re.search(r"\d", password):
        return False, "Password must contain at least one numerical digit."
    if not re.search(r"[!@#$%^&*()_+\-=\[\]{};':\",.<>/?\\|`~]", password):
        return False, "Password must contain at least one special character."
    return True, "Password meets security policy requirements."


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Generate signed JWT access token with unique jti claim for session revocation."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(hours=24))
    to_encode.update({
        "exp": expire,
        "jti": to_encode.get("jti") or secrets.token_hex(16),
        "iat": datetime.now(timezone.utc),
    })
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm="HS256")


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate signed JWT access token."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        return payload
    except Exception:
        return None
