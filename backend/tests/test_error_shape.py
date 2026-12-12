"""RED tests for the JSON error envelope the SPA parses."""
from tests.helpers import register_user


def _fields(detail: list[dict]) -> set[str]:
    return {str(entry["loc"][-1]) for entry in detail}


def test_register_validation_errors_use_the_fastapi_detail_array(client):
    response = client.post(
        "/api/auth/register",
        json={"email": "not-an-email", "password": "short", "full_name": ""},
    )

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert all("loc" in entry and "msg" in entry for entry in detail)
    assert {"email", "password", "full_name"} <= _fields(detail)


def test_event_validation_errors_name_the_body_field(client, admin_headers):
    response = client.post("/api/events", headers=admin_headers, json={})

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert all(entry["loc"][0] == "body" for entry in detail)
    assert {
        "code",
        "name",
        "venue",
        "category",
        "starts_at",
        "ticket_price",
        "total_seats",
    } <= _fields(detail)


def test_query_validation_errors_are_structured(client, admin_headers):
    response = client.get("/api/events", params={"page": 0}, headers=admin_headers)

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert detail[0]["loc"][0] == "query"


def test_model_level_query_errors_are_structured(client, admin_headers):
    response = client.get(
        "/api/events/search",
        params={"min_price": "100.00", "max_price": "10.00"},
        headers=admin_headers,
    )

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert "min_price cannot be greater than max_price" in detail[0]["msg"]


def test_domain_errors_keep_a_string_detail(client):
    register_user(client, "duplicate@example.com")

    response = client.post(
        "/api/auth/register",
        json={
            "email": "duplicate@example.com",
            "password": "s3cret-pass",
            "full_name": "Duplicate",
        },
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Email already registered"
