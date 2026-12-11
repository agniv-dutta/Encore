"""RED tests for registration, login and token issuing."""
import jwt
import pytest

from app.core.config import get_settings
from app.core.security import verify_password
from app.models import User


def _register(client, email="alice@example.com", password="s3cret-pass", full_name="Alice"):
    return client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )


def test_register_returns_user_without_credentials(client, db_session):
    response = _register(client, email="Alice@Example.com")

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "alice@example.com"
    assert body["full_name"] == "Alice"
    assert body["role"] == "user"
    assert "id" in body
    assert "password" not in body
    assert "password_hash" not in body

    user = db_session.query(User).filter_by(email="alice@example.com").one()
    assert user.password_hash != "s3cret-pass"
    assert verify_password("s3cret-pass", user.password_hash)


def test_register_duplicate_email_is_case_insensitive(client):
    assert _register(client, email="alice@example.com").status_code == 201

    response = _register(client, email="ALICE@example.com")

    assert response.status_code == 409
    assert response.json()["detail"] == "Email already registered"


def test_register_admin_email_gets_admin_role(client):
    admin_email = get_settings().admin_email

    response = _register(client, email=admin_email.upper())

    assert response.status_code == 201
    assert response.json()["role"] == "admin"


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "not-an-email", "password": "s3cret-pass", "full_name": "Alice"},
        {"email": "alice@example.com", "password": "short", "full_name": "Alice"},
        {"email": "alice@example.com", "password": "s3cret-pass"},
        {"password": "s3cret-pass", "full_name": "Alice"},
    ],
)
def test_register_validation_errors(client, payload):
    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 422
    assert "detail" in response.json()


def test_login_returns_bearer_token(client):
    _register(client)

    response = client.post(
        "/api/auth/login", json={"email": "alice@example.com", "password": "s3cret-pass"}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    payload = jwt.decode(body["access_token"], options={"verify_signature": False})
    assert payload["role"] == "user"
    assert payload["sub"].isdigit()
    assert "exp" in payload


def test_login_wrong_password_and_unknown_email_share_generic_message(client):
    _register(client)

    wrong_password = client.post(
        "/api/auth/login", json={"email": "alice@example.com", "password": "not-the-one"}
    )
    unknown_email = client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "s3cret-pass"}
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_password.json()["detail"] == unknown_email.json()["detail"]
    assert wrong_password.json()["detail"] == "Invalid email or password"
