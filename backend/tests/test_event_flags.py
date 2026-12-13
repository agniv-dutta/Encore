"""RED tests for server-computed availability flags on event responses."""
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from freezegun import freeze_time

from app.core.config import get_settings
from app.models import Category, Event
from app.schemas.event import EventRead
from tests.helpers import auth_headers, create_event, login_user, register_user

FROZEN_NOW = "2026-05-01 12:00:00"


def _event(**overrides) -> Event:
    values = {
        "id": 1,
        "code": "FLAG-1",
        "name": "Flag Test",
        "venue": "The Foundry",
        "category": Category.CONCERT,
        "starts_at": datetime(2026, 5, 2, 12, tzinfo=UTC),
        "ticket_price": Decimal("10.00"),
        "total_seats": 2,
        "seats_available": 0,
        "created_at": datetime(2026, 4, 1, 12, tzinfo=UTC),
    }
    values.update(overrides)
    return Event(**values)


@freeze_time(FROZEN_NOW)
def test_event_read_marks_a_future_sold_out_event():
    read = EventRead.model_validate(_event())

    assert read.is_sold_out is True
    assert read.has_started is False


@freeze_time(FROZEN_NOW)
def test_event_read_marks_a_started_event():
    started = EventRead.model_validate(
        _event(starts_at=datetime(2026, 5, 1, 11, tzinfo=UTC), seats_available=1)
    )
    on_the_dot = EventRead.model_validate(
        _event(starts_at=datetime(2026, 5, 1, 12, tzinfo=UTC), seats_available=1)
    )

    assert started.has_started is True
    assert started.is_sold_out is False
    assert on_the_dot.has_started is True


@freeze_time(FROZEN_NOW)
def test_list_and_search_responses_expose_availability_flags(client):
    # Tokens carry iat/exp, so mint both inside the frozen window.
    admin_email = get_settings().admin_email
    register_user(client, admin_email, full_name="Admin")
    admin_headers = auth_headers(login_user(client, admin_email))

    user_email = "flag.reader@example.com"
    register_user(client, user_email)
    user_headers = auth_headers(login_user(client, user_email))

    create_event(
        client,
        admin_headers,
        code="EVT-FLAGS",
        name="Flag Test",
        starts_at=(datetime.now(UTC) + timedelta(days=1)).isoformat(),
        total_seats=2,
    )

    listed = client.get("/api/events", headers=user_headers).json()["items"][0]
    assert listed["is_sold_out"] is False
    assert listed["has_started"] is False

    client.post(
        f"/api/events/{listed['id']}/book", json={"tickets": 2}, headers=user_headers
    )

    sold_out = client.get("/api/events", headers=user_headers).json()["items"][0]
    assert sold_out["is_sold_out"] is True
    assert sold_out["has_started"] is False

    search = client.get(
        "/api/events/search", params={"q": "Flag"}, headers=user_headers
    ).json()
    assert search["items"][0]["is_sold_out"] is True


def test_openapi_event_schema_documents_the_flags(client):
    schemas = client.get("/openapi.json").json()["components"]["schemas"]["EventRead"]

    assert "is_sold_out" in schemas["properties"]
    assert "has_started" in schemas["properties"]
