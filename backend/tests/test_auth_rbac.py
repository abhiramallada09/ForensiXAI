import uuid
import pytest
from datetime import datetime, timezone, timedelta
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.main import app
from backend.app.core.database import get_db, SessionLocal
from backend.app.core.security import (
    validate_password_strength,
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)
from backend.app.models.user import User, UserRole, TokenBlacklist
from backend.app.models.case import Case, CaseMember

client = TestClient(app)


def test_password_strength_validator():
    """Verify password policy rejects weak passwords and accepts compliant ones."""
    # Too short (< 8 chars)
    valid, msg = validate_password_strength("Short1!")
    assert not valid
    assert "at least 8" in msg

    # Missing uppercase
    valid, msg = validate_password_strength("lowercase123!")
    assert not valid
    assert "uppercase" in msg

    # Missing lowercase
    valid, msg = validate_password_strength("UPPERCASE123!")
    assert not valid
    assert "lowercase" in msg

    # Missing digit
    valid, msg = validate_password_strength("NoDigitsHere!@#")
    assert not valid
    assert "digit" in msg

    # Missing special char
    valid, msg = validate_password_strength("NoSpecialChar123")
    assert not valid
    assert "special character" in msg

    # Compliant password
    valid, msg = validate_password_strength("ValidSecurePass#2026!")
    assert valid
    assert "meets" in msg.lower()


def test_auth_signup_enforces_password_policy():
    """Verify signup endpoint strictly rejects non-compliant passwords."""
    uid = uuid.uuid4().hex[:6]
    response = client.post(
        "/api/v1/auth/signup",
        json={
            "email": f"weak_{uid}@forensix.internal",
            "password": "weak",
            "full_name": "Weak Tester",
            "role": "investigator",
        },
    )
    assert response.status_code == 422 or response.status_code == 400


def test_auth_login_and_logout_revocation():
    """Verify that logging out invalidates the token jti and subsequent requests are blocked."""
    uid = uuid.uuid4().hex[:6]
    email = f"logout_{uid}@forensix.internal"
    pwd = "SecurePassword#2026!"

    signup_resp = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "password": pwd,
            "full_name": "Logout Tester",
            "role": "lead_investigator",
        },
    )
    assert signup_resp.status_code == 201

    login_resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": pwd,
        },
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # /auth/me should succeed
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == email

    # Logout
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
    assert logout_resp.json()["status"] == "logged_out"

    # Subsequent request using the revoked token must return 401
    revoked_resp = client.get("/api/v1/auth/me", headers=headers)
    assert revoked_resp.status_code == 401
    assert "revoked" in revoked_resp.json()["detail"].lower()


def test_auth_failed_login_lockout():
    """Verify that 5 failed logins triggers account lockout for 15 minutes."""
    uid = uuid.uuid4().hex[:6]
    email = f"lockout_{uid}@forensix.internal"
    pwd = "CorrectPassword#2026!"

    signup_resp = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "password": pwd,
            "full_name": "Lockout Tester",
            "role": "investigator",
        },
    )
    assert signup_resp.status_code == 201

    # First 4 attempts return 401 Unauthorized
    for i in range(4):
        resp = client.post(
            "/api/v1/auth/login",
            json={
                "email": email,
                "password": "WrongPassword!999",
            },
        )
        assert resp.status_code == 401

    # 5th failed attempt triggers 15-minute lockout and returns 403 Forbidden
    resp5 = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": "WrongPassword!999",
        },
    )
    assert resp5.status_code == 403
    assert "locked" in resp5.json()["detail"].lower()

    # 6th attempt should also be blocked with 403 Forbidden (account locked)
    locked_resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": pwd,  # even with correct password
        },
    )
    assert locked_resp.status_code == 403
    assert "locked" in locked_resp.json()["detail"].lower()


def test_change_password_revokes_active_session():
    """Verify password change verifies current password, updates hash, and revokes old session."""
    uid = uuid.uuid4().hex[:6]
    email = f"pw_change_{uid}@forensix.internal"
    old_pwd = "OldPassword#2026!"
    new_pwd = "NewSecurePassword#2026!"

    signup_resp = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email,
            "password": old_pwd,
            "full_name": "Password Changer",
            "role": "investigator",
        },
    )
    assert signup_resp.status_code == 201

    login_resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": old_pwd,
        },
    )
    assert login_resp.status_code == 200
    old_token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {old_token}"}

    # Wrong current password fails
    fail_resp = client.post(
        "/api/v1/auth/change-password",
        json={
            "current_password": "WrongPassword!123",
            "new_password": new_pwd,
        },
        headers=headers,
    )
    assert fail_resp.status_code == 400

    # Successful password change
    succ_resp = client.post(
        "/api/v1/auth/change-password",
        json={
            "current_password": old_pwd,
            "new_password": new_pwd,
        },
        headers=headers,
    )
    assert succ_resp.status_code == 200

    # Old token is now revoked
    old_token_resp = client.get("/api/v1/auth/me", headers=headers)
    assert old_token_resp.status_code == 401

    # Login with new password succeeds
    new_login = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": new_pwd,
        },
    )
    assert new_login.status_code == 200


def test_role_based_access_control_users_list():
    """Verify /auth/users requires at least LEAD_INVESTIGATOR role."""
    uid = uuid.uuid4().hex[:6]
    analyst_email = f"analyst_{uid}@forensix.internal"
    lead_email = f"lead_{uid}@forensix.internal"
    pwd = "SecurePassword#2026!"

    # Register a standard analyst
    client.post(
        "/api/v1/auth/signup",
        json={
            "email": analyst_email,
            "password": pwd,
            "full_name": "Analyst Tester",
            "role": "analyst",
        },
    )
    analyst_login = client.post(
        "/api/v1/auth/login",
        json={"email": analyst_email, "password": pwd},
    )
    analyst_token = analyst_login.json()["access_token"]

    # Analyst accessing user list should get 403 Forbidden
    analyst_get_users = client.get(
        "/api/v1/auth/users",
        headers={"Authorization": f"Bearer {analyst_token}"},
    )
    assert analyst_get_users.status_code == 403

    # Register a lead investigator
    client.post(
        "/api/v1/auth/signup",
        json={
            "email": lead_email,
            "password": pwd,
            "full_name": "Lead Investigator",
            "role": "lead_investigator",
        },
    )
    lead_login = client.post(
        "/api/v1/auth/login",
        json={"email": lead_email, "password": pwd},
    )
    lead_token = lead_login.json()["access_token"]

    # Lead investigator accessing user list should succeed (200 OK)
    lead_get_users = client.get(
        "/api/v1/auth/users",
        headers={"Authorization": f"Bearer {lead_token}"},
    )
    assert lead_get_users.status_code == 200
    assert isinstance(lead_get_users.json(), list)


def test_case_tenancy_and_idor_prevention():
    """
    Verify:
    1. User A creates Case A.
    2. User B cannot access Case A (returns 403 Forbidden).
    3. User A adds User B as a VIEWER member.
    4. User B can now read Case A.
    5. User B (as VIEWER) cannot perform write actions (e.g. rebuild timeline) -> returns 403.
    """
    uid = uuid.uuid4().hex[:6]
    email_a = f"user_a_{uid}@forensix.internal"
    email_b = f"user_b_{uid}@forensix.internal"
    pwd_a = "UserPassA#2026!"
    pwd_b = "UserPassB#2026!"

    # 1. User A (Investigator)
    client.post(
        "/api/v1/auth/signup",
        json={
            "email": email_a,
            "password": pwd_a,
            "full_name": "Investigator A",
            "role": "investigator",
        },
    )
    tok_a = client.post(
        "/api/v1/auth/login",
        json={"email": email_a, "password": pwd_a},
    ).json()["access_token"]
    headers_a = {"Authorization": f"Bearer {tok_a}"}

    # 2. User B (Analyst)
    b_signup = client.post(
        "/api/v1/auth/signup",
        json={
            "email": email_b,
            "password": pwd_b,
            "full_name": "Analyst B",
            "role": "analyst",
        },
    )
    user_b_id = b_signup.json()["user"]["id"]
    tok_b = client.post(
        "/api/v1/auth/login",
        json={"email": email_b, "password": pwd_b},
    ).json()["access_token"]
    headers_b = {"Authorization": f"Bearer {tok_b}"}

    # 3. User A creates a case
    case_num = f"CAS-{uid}"
    create_case_resp = client.post(
        "/api/v1/cases",
        json={
            "case_number": case_num,
            "name": f"Tenancy Test Case {uid}",
            "description": "Validating multi-tenant case boundary",
            "priority": "HIGH",
        },
        headers=headers_a,
    )
    assert create_case_resp.status_code == 201
    case_id = create_case_resp.json()["id"]

    # 4. User B attempts to access Case A -> Must be 403 Forbidden (IDOR prevented)
    b_access = client.get(f"/api/v1/cases/{case_id}", headers=headers_b)
    assert b_access.status_code == 403

    # 5. User A adds User B as a VIEWER
    add_member = client.post(
        f"/api/v1/cases/{case_id}/members",
        json={"user_id": user_b_id, "case_role": "VIEWER"},
        headers=headers_a,
    )
    assert add_member.status_code == 201

    # 6. User B can now read Case A
    b_read = client.get(f"/api/v1/cases/{case_id}", headers=headers_b)
    assert b_read.status_code == 200
    assert b_read.json()["id"] == case_id

    # 7. User B tries to perform a WRITE operation (rebuilding timeline) -> Must return 403
    b_write = client.post(f"/api/v1/cases/{case_id}/timeline/rebuild", headers=headers_b)
    assert b_write.status_code == 403
    assert "read-only" in b_write.json()["detail"].lower()


def test_update_profile_username_and_email():
    """Verify investigator can update username, email, full name, and organization with duplicate protection."""
    uid = uuid.uuid4().hex[:6]
    orig_email = f"profile_orig_{uid}@forensix.internal"
    orig_username = f"user_orig_{uid}"
    pwd = "SecurePassword#2026!"

    client.post(
        "/api/v1/auth/signup",
        json={
            "email": orig_email,
            "username": orig_username,
            "password": pwd,
            "full_name": "Original Name",
            "role": "investigator",
        },
    )

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"username_or_email": orig_username, "password": pwd},
    )
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Successfully update username, email, full_name, organization
    new_uname = f"updated_{uid}"
    new_email = f"updated_{uid}@forensix.internal"
    new_name = "Chief Examiner Abhiram"
    new_org = "National Cyber Crime Unit"

    update_resp = client.patch(
        "/api/v1/auth/profile",
        json={
            "username": new_uname,
            "email": new_email,
            "full_name": new_name,
            "organization": new_org,
        },
        headers=headers,
    )
    assert update_resp.status_code == 200
    data = update_resp.json()
    assert data["username"] == new_uname
    assert data["email"] == new_email
    assert data["full_name"] == new_name
    assert data["organization"] == new_org

    # 2. Confirm via GET /auth/me
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["username"] == new_uname
    assert me_resp.json()["email"] == new_email

    # 3. Conflict rejection: try updating to an existing username
    conflict_uid = uuid.uuid4().hex[:6]
    client.post(
        "/api/v1/auth/signup",
        json={
            "email": f"conflict_{conflict_uid}@forensix.internal",
            "username": f"existing_{conflict_uid}",
            "password": pwd,
        },
    )

    bad_update = client.patch(
        "/api/v1/auth/profile",
        json={"username": f"existing_{conflict_uid}"},
        headers=headers,
    )
    assert bad_update.status_code == 409
    assert "already in use" in bad_update.json()["detail"].lower()


def test_forgot_password_reset_flow():
    """
    Verify Forgot Password flow:
    1. Register user with InitialPassword#123!
    2. Attempt forgot-password with invalid complexity -> 422
    3. Reset password to NewRecoveredPassword#999! -> 200
    4. Login with old password -> 401
    5. Login with new password -> 200
    """
    uid = uuid.uuid4().hex[:6]
    email = f"recovery_{uid}@forensix.internal"
    username = f"recov_{uid}"
    old_pwd = "InitialPassword#123!"
    new_pwd = "NewRecoveredPassword#999!"

    # 1. Signup
    signup_res = client.post(
        "/api/v1/auth/signup",
        json={"email": email, "username": username, "password": old_pwd, "full_name": "Recovery User"},
    )
    assert signup_res.status_code == 201

    # 2. Weak new password rejected
    weak_res = client.post(
        "/api/v1/auth/forgot-password",
        json={"username_or_email": username, "new_password": "weak"},
    )
    assert weak_res.status_code == 422

    # 3. Successful reset
    reset_res = client.post(
        "/api/v1/auth/forgot-password",
        json={"username_or_email": email, "new_password": new_pwd, "confirm_password": new_pwd},
    )
    assert reset_res.status_code == 200
    assert reset_res.json()["success"] is True

    # 4. Old password fails
    old_login = client.post(
        "/api/v1/auth/login",
        json={"username_or_email": username, "password": old_pwd},
    )
    assert old_login.status_code == 401

    # 5. New password succeeds
    new_login = client.post(
        "/api/v1/auth/login",
        json={"username_or_email": username, "password": new_pwd},
    )
    assert new_login.status_code == 200
    assert "access_token" in new_login.json()
