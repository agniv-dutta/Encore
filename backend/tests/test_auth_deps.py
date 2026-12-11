"""RED tests for the current-user and admin-guard dependencies.

The protected routes below exist only in this test module so the production
app never exposes a debug endpoint.
"""
import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from freezegun import freeze_time

from app.api.deps import get_current_user, require_admin
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import create_access_token
from app.main import create_app
from app.models import User


@pytest.fixture()
def guarded_client(db_session):
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db_session

    @app.get("/_test/me")
    def _me(user: User = Depends(get_current_user)):
        return {"id": user.id, "role": user.role.value}

    @app.get("/_test/admin")
    def _admin(user: User = Depends(require_admin)):
        return {"id": user.id, "role": user.role.value}

    with TestClient(app) as client:
        yield client


def _register(client, email="alice@example.com", password="s3cret-pass"):
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": "Alice"},
    )
    assert response.status_code == 201
    return response.json()


def _login(client, email="alice@example.com", password="s3cret-pass"):
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["access_token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_protected_route_without_token_is_401(guarded_client):
    response = guarded_client.get("/_test/me")

    assert response.status_code == 401
    assert response.json()["detail"]


def test_protected_route_with_malformed_token_is_401(guarded_client):
    response = guarded_client.get("/_test/me", headers=_auth("not-a-jwt"))

    assert response.status_code == 401


def test_protected_route_with_expired_token_is_401(guarded_client):
    _register(guarded_client)
    with freeze_time("2026-02-01 10:00:00"):
        token = _login(guarded_client)

    with freeze_time("2026-02-01 12:00:00"):
        response = guarded_client.get("/_test/me", headers=_auth(token))

    assert response.status_code == 401


def test_token_for_deleted_user_is_401(guarded_client, db_session):
    user = _register(guarded_client)
    token = _login(guarded_client)

    db_session.delete(db_session.get(User, user["id"]))
    db_session.commit()

    response = guarded_client.get("/_test/me", headers=_auth(token))

    assert response.status_code == 401


def test_valid_user_token_can_read_own_identity(guarded_client):
    user = _register(guarded_client)
    token = _login(guarded_client)

    response = guarded_client.get("/_test/me", headers=_auth(token))

    assert response.status_code == 200
    assert response.json() == {"id": user["id"], "role": "user"}


def test_non_admin_is_forbidden_from_admin_route(guarded_client):
    _register(guarded_client)
    token = _login(guarded_client)

    response = guarded_client.get("/_test/admin", headers=_auth(token))

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin privileges required"


def test_admin_token_can_access_admin_route(guarded_client):
    email = get_settings().admin_email
    _register(guarded_client, email=email)
    token = _login(guarded_client, email=email)

    response = guarded_client.get("/_test/admin", headers=_auth(token))

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


def test_token_signed_for_unknown_subject_is_401(guarded_client):
    token = create_access_token(user_id=999_999, role="user")

    response = guarded_client.get("/_test/me", headers=_auth(token))

    assert response.status_code == 401
