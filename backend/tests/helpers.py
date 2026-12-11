"""Small HTTP helpers shared by the API-level tests."""
from datetime import datetime, timedelta, timezone
from uuid import uuid4


def unique_email(prefix: str = "user") -> str:
    return f"{prefix}-{uuid4().hex[:10]}@example.com"


def register_user(
    client,
    email: str,
    password: str = "s3cret-pass",
    full_name: str = "Test User",
) -> dict:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert response.status_code == 201, response.text
    return response.json()


def login_user(client, email: str, password: str = "s3cret-pass") -> str:
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def event_payload(**overrides) -> dict:
    payload = {
        "code": f"EVT-{uuid4().hex[:8].upper()}",
        "name": "Test Event",
        "venue": "Test Arena",
        "category": "concert",
        "starts_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "ticket_price": "25.00",
        "total_seats": 10,
    }
    payload.update(overrides)
    return payload


def create_event(client, headers: dict, **overrides) -> dict:
    response = client.post("/api/events", json=event_payload(**overrides), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()
