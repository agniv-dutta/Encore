"""RED tests for the current-user endpoint the SPA uses to learn its role."""
from app.models import User
from tests.helpers import auth_headers, login_user, register_user


def test_me_returns_the_authenticated_user(client, db_session):
    email = "me.user@example.com"
    register_user(client, email, full_name="Me Myself")
    token = login_user(client, email)

    response = client.get("/api/auth/me", headers=auth_headers(token))

    assert response.status_code == 200
    body = response.json()
    user = db_session.query(User).filter_by(email=email).one()
    assert body["id"] == user.id
    assert body["email"] == email
    assert body["full_name"] == "Me Myself"
    assert body["role"] == "user"
    assert "created_at" in body
    assert "password" not in body
    assert "password_hash" not in body


def test_me_reports_the_admin_role(client, admin_headers):
    response = client.get("/api/auth/me", headers=admin_headers)

    assert response.status_code == 200
    assert response.json()["role"] == "admin"


def test_me_requires_a_bearer_token(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"]


def test_me_rejects_an_unreadable_token(client):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-jwt"})

    assert response.status_code == 401
    assert response.json()["detail"]
