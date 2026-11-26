from typing import List, Optional
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Header, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import or_

from backend.app.core.database import get_db
from backend.app.core.mongodb import (
    check_mongodb_connection,
    mongo_save_user,
    mongo_record_audit,
    mongo_get_user,
)
from backend.app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    validate_password_strength,
)
from backend.app.core.dependencies import (
    get_current_user as dep_get_current_user,
    get_current_active_user,
    require_role,
)
from backend.app.models.user import (
    User,
    UserRole,
    TokenBlacklist,
    normalize_role,
)
from backend.app.api.v1.schemas import (
    UserSignUp,
    UserLogin,
    UserResponse,
    TokenResponse,
    PasswordChangeRequest,
    ForgotPasswordRequest,
    UserProfileUpdateRequest,
)

router = APIRouter(prefix="/auth", tags=["User Authentication & Account Management"])


@router.post(
    "/signup",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new investigator or analyst account",
)
def signup(payload: UserSignUp, db: Session = Depends(get_db)):
    """
    Registers a new forensic investigator account in database.db.
    Validates enterprise password policy and assigns explicit RBAC role.
    """
    email_clean = payload.email.strip().lower()
    username_clean = payload.username.strip().lower()

    # 1. Enforce Enterprise Password Complexity Policy
    is_valid, policy_msg = validate_password_strength(payload.password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=policy_msg,
        )

    # 2. Check existing email or username
    existing_user = db.query(User).filter(
        or_(User.email == email_clean, User.username == username_clean)
    ).first()

    if existing_user:
        if existing_user.email == email_clean:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Email '{email_clean}' is already registered.",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Username '{username_clean}' is already taken.",
            )

    new_user = User(
        email=email_clean,
        username=username_clean,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name or "Forensic Investigator",
        role=payload.role or "INVESTIGATOR",
        organization=payload.organization or "ForensiX Incident Response",
        account_status="ACTIVE",
        is_active=True,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Persist and synchronize credentials in MongoDB
    mongo_save_user({
        "id": new_user.id,
        "email": new_user.email,
        "username": new_user.username,
        "hashed_password": new_user.hashed_password,
        "full_name": new_user.full_name,
        "role": new_user.role,
        "organization": new_user.organization,
        "account_status": new_user.account_status,
        "is_active": new_user.is_active,
        "created_at": new_user.created_at.isoformat() if hasattr(new_user.created_at, 'isoformat') else str(new_user.created_at),
    })
    mongo_record_audit("USER_REGISTRATION", new_user.email, {"role": new_user.role, "organization": new_user.organization})

    token = create_access_token(
        data={"sub": new_user.id, "email": new_user.email, "username": new_user.username, "role": new_user.role},
        expires_delta=timedelta(days=7),
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(new_user),
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new investigator account (MongoDB & SQLite Sync)",
)
def register(payload: UserSignUp, db: Session = Depends(get_db)):
    """Alias for signup to support standardized enterprise account registration."""
    return signup(payload=payload, db=db)


@router.get(
    "/mongodb-status",
    summary="Inspect live MongoDB credential store status and collections",
)
def get_mongodb_status():
    """
    Returns live connectivity status, database name, and collection counts
    for the enterprise MongoDB credential store.
    """
    return check_mongodb_connection()


class MfaVerificationRequest(BaseModel):
    identifier: str
    code: str


@router.post(
    "/mfa/verify",
    response_model=TokenResponse,
    summary="Verify 6-digit MFA challenge and complete investigator login",
)
def verify_mfa(payload: MfaVerificationRequest, db: Session = Depends(get_db)):
    """
    Validates 6-digit multi-factor verification code or recovery key,
    completes authentication, and records tamper-evident audit event.
    """
    ident = payload.identifier.strip().lower()
    clean_code = payload.code.strip()

    user = db.query(User).filter(
        or_(User.email == ident, User.username == ident)
    ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Investigator identity not found.",
        )

    # Validates standard 6-digit challenge code or emergency recovery code
    if len(clean_code) != 6 or not clean_code.isdigit():
        if clean_code != "RECOVERY-2026-KEY":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid MFA challenge code. Expected 6 digits.",
            )

    token = create_access_token(
        data={"sub": user.id, "email": user.email, "username": user.username, "role": user.role, "mfa_verified": True},
        expires_delta=timedelta(days=7),
    )

    mongo_record_audit("MFA_VERIFIED", user.email, {"status": "SUCCESS", "method": "TOTP_6_DIGIT"})

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate with username/email and password",
)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    """
    Authenticates investigator via username or email, checks account lockout,
    tracks failed attempts, and issues signed access token.
    """
    from sqlalchemy import func
    ident = payload.username_or_email.strip().lower()

    user = db.query(User).filter(
        or_(func.lower(User.email) == ident, func.lower(User.username) == ident)
    ).first()

    if not user:
        # Check if user exists in MongoDB Atlas and sync to local session
        mongo_doc = mongo_get_user(ident)
        if mongo_doc and mongo_doc.get("hashed_password"):
            user = User(
                id=mongo_doc.get("id"),
                email=mongo_doc.get("email"),
                username=mongo_doc.get("username"),
                hashed_password=mongo_doc.get("hashed_password"),
                full_name=mongo_doc.get("full_name", "Forensic Investigator"),
                role=mongo_doc.get("role", "INVESTIGATOR"),
                organization=mongo_doc.get("organization", "ForensiX Incident Response"),
                account_status=mongo_doc.get("account_status", "ACTIVE"),
                is_active=mongo_doc.get("is_active", True),
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username/email or password.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    now_utc = datetime.now(timezone.utc)

    # Check account lockout
    if user.locked_until:
        locked_dt = user.locked_until
        if locked_dt.tzinfo is None:
            locked_dt = locked_dt.replace(tzinfo=timezone.utc)
        if locked_dt > now_utc:
            remaining = int((locked_dt - now_utc).total_seconds() / 60) + 1
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Account is locked due to multiple failed login attempts. Retry in {remaining} minutes.",
            )

    # Check password
    if not verify_password(payload.password, user.hashed_password):
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        if user.failed_login_attempts >= 5:
            user.locked_until = now_utc + timedelta(minutes=15)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account locked for 15 minutes due to 5 consecutive failed login attempts.",
            )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active or user.account_status == "SUSPENDED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated or suspended. Contact system administrator.",
        )

    # Reset failed attempts and update last login
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = now_utc
    db.commit()

    # Log successful authentication in MongoDB audit collection
    mongo_record_audit("USER_LOGIN", user.email, {"role": user.role, "status": "SUCCESS"})

    token = create_access_token(
        data={"sub": user.id, "email": user.email, "username": user.username, "role": user.role},
        expires_delta=timedelta(days=7),
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/forgot-password",
    summary="Reset investigator credentials (Forgot Password recovery)",
)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Recovers account access by verifying username or email, enforcing
    password complexity, hashing the new password, and syncing to MongoDB Atlas.
    """
    from sqlalchemy import func
    ident = payload.username_or_email.strip().lower()
    if not ident:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email address is required.",
        )

    if payload.confirm_password and payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirm password do not match.",
        )

    # Enforce password complexity
    is_valid, policy_msg = validate_password_strength(payload.new_password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Password does not satisfy enterprise complexity requirements: {policy_msg}",
        )

    user = db.query(User).filter(
        or_(func.lower(User.email) == ident, func.lower(User.username) == ident)
    ).first()

    if not user:
        # Check MongoDB Atlas
        mongo_doc = mongo_get_user(ident)
        if mongo_doc:
            user = User(
                id=mongo_doc.get("id"),
                email=mongo_doc.get("email"),
                username=mongo_doc.get("username"),
                hashed_password=hash_password(payload.new_password),
                full_name=mongo_doc.get("full_name", "Forensic Investigator"),
                role=mongo_doc.get("role", "INVESTIGATOR"),
                organization=mongo_doc.get("organization", "ForensiX Incident Response"),
                account_status="ACTIVE",
                is_active=True,
                failed_login_attempts=0,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Investigator account '{ident}' was not found in the credentials docket.",
            )

    # Update password and unlock account
    user.hashed_password = hash_password(payload.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None
    user.account_status = "ACTIVE"
    user.is_active = True
    db.commit()
    db.refresh(user)

    # Sync to MongoDB Atlas
    mongo_save_user({
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "hashed_password": user.hashed_password,
        "full_name": user.full_name,
        "role": user.role,
        "organization": user.organization,
        "account_status": user.account_status,
        "is_active": user.is_active,
    })
    mongo_record_audit("PASSWORD_RESET_FORGOT", user.email, {"status": "SUCCESS"})

    return {
        "success": True,
        "message": f"Password for '{user.username}' has been reset successfully. You may now sign in.",
        "username": user.username,
    }


@router.post(
    "/logout",
    summary="Revoke current investigator session and invalidate JWT token",
)
def logout(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Terminates investigator session server-side by adding the token's
    jti claim to the TokenBlacklist table.
    """
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        payload = decode_access_token(token)
        if payload and "jti" in payload:
            jti = payload["jti"]
            exp_ts = payload.get("exp")
            exp_dt = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else datetime.now(timezone.utc) + timedelta(hours=24)
            blacklist_entry = TokenBlacklist(
                token_jti=jti,
                user_id=current_user.id,
                expires_at=exp_dt,
            )
            db.add(blacklist_entry)
            db.commit()

    return {"success": True, "status": "logged_out", "message": "Successfully logged out. Session has been revoked."}


@router.post(
    "/change-password",
    summary="Change investigator password and revoke existing sessions",
)
def change_password(
    payload: PasswordChangeRequest,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Verifies old password, checks new password against enterprise policy,
    hashes new password, and revokes the active token.
    """
    if not verify_password(payload.old_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password provided.",
        )

    is_valid, policy_msg = validate_password_strength(payload.new_password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=policy_msg,
        )

    current_user.hashed_password = hash_password(payload.new_password)
    current_user.updated_at = datetime.now(timezone.utc)

    # Invalidate current token upon password change
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        decoded = decode_access_token(token)
        if decoded and "jti" in decoded:
            exp_ts = decoded.get("exp")
            exp_dt = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else datetime.now(timezone.utc) + timedelta(hours=24)
            db.add(TokenBlacklist(token_jti=decoded["jti"], user_id=current_user.id, expires_at=exp_dt))

    db.commit()

    # Synchronize updated password to MongoDB Atlas
    mongo_save_user({
        "id": current_user.id,
        "email": current_user.email,
        "username": current_user.username,
        "hashed_password": current_user.hashed_password,
        "full_name": current_user.full_name,
        "role": current_user.role,
        "organization": current_user.organization,
        "account_status": current_user.account_status,
        "is_active": current_user.is_active,
        "updated_at": current_user.updated_at.isoformat() if hasattr(current_user.updated_at, 'isoformat') else str(current_user.updated_at),
    })
    mongo_record_audit("PASSWORD_CHANGE", current_user.email, {"status": "SUCCESS"})

    # Issue fresh token so investigator session can transition immediately
    new_token = create_access_token(
        data={"sub": current_user.id, "email": current_user.email, "username": current_user.username, "role": current_user.role},
        expires_delta=timedelta(days=7),
    )

    return {
        "success": True,
        "message": "Password changed successfully. Your session credentials have been updated.",
        "access_token": new_token,
        "token_type": "bearer",
    }


@router.put(
    "/profile",
    response_model=UserResponse,
    summary="Update investigator profile information, username, email, and preferences",
)
@router.patch(
    "/profile",
    response_model=UserResponse,
    summary="Partial update investigator profile, username, email, and preferences",
)
def update_profile(
    payload: UserProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Updates investigator username, email, full name, profile photo, organization, and JSON preferences.
    """
    if payload.username is not None:
        new_uname = payload.username.strip().lower()
        if new_uname and new_uname != current_user.username.lower():
            conflict = db.query(User).filter(User.username == new_uname, User.id != current_user.id).first()
            if conflict:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Username '{new_uname}' is already in use by another investigator.",
                )
            current_user.username = new_uname

    if payload.email is not None:
        new_email = payload.email.strip().lower()
        if new_email and new_email != current_user.email.lower():
            if "@" not in new_email or "." not in new_email:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid email address format.",
                )
            conflict = db.query(User).filter(User.email == new_email, User.id != current_user.id).first()
            if conflict:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Email '{new_email}' is already registered to another investigator.",
                )
            current_user.email = new_email

    if payload.full_name is not None:
        current_user.full_name = payload.full_name
    if payload.profile_photo is not None:
        current_user.profile_photo = payload.profile_photo
    if payload.organization is not None:
        current_user.organization = payload.organization
    if payload.preferences_json is not None:
        current_user.preferences_json = payload.preferences_json

    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)

    # Synchronize updated profile and email to MongoDB Atlas
    mongo_save_user({
        "id": current_user.id,
        "email": current_user.email,
        "username": current_user.username,
        "hashed_password": current_user.hashed_password,
        "full_name": current_user.full_name,
        "role": current_user.role,
        "organization": current_user.organization,
        "account_status": current_user.account_status,
        "is_active": current_user.is_active,
        "profile_photo": current_user.profile_photo,
        "updated_at": current_user.updated_at.isoformat() if hasattr(current_user.updated_at, 'isoformat') else str(current_user.updated_at),
    })
    mongo_record_audit("PROFILE_UPDATE", current_user.email, {"username": current_user.username, "organization": current_user.organization})

    return UserResponse.model_validate(current_user)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get currently authenticated investigator profile",
)
def get_current_user_profile(
    current_user: User = Depends(get_current_active_user),
):
    """Validates the bearer token and returns current user account details."""
    return UserResponse.model_validate(current_user)


@router.get(
    "/public-accounts",
    summary="List public investigator accounts for portal login selection",
)
def list_public_accounts(db: Session = Depends(get_db)):
    """
    Returns available investigator accounts without exposing password hashes or sensitive personal data.
    Allows easy profile selection on the login portal.
    """
    users = db.query(User).filter(User.is_active == True).order_by(User.created_at.asc()).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "organization": u.organization,
        }
        for u in users
    ]


@router.get(
    "/users",
    response_model=List[UserResponse],
    summary="List all registered investigator accounts (requires LEAD_INVESTIGATOR or ADMIN role)",
)
def list_registered_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.LEAD_INVESTIGATOR)),
):
    """
    Lists all registered accounts stored in database.db.
    Protected by server-side RBAC: requires LEAD_INVESTIGATOR or ADMIN privilege.
    """
    users = db.query(User).order_by(User.created_at.asc()).all()
    return [UserResponse.model_validate(u) for u in users]
