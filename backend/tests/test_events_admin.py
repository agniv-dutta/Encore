"""RED tests for admin event management (create / update / delete)."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from app.models import Booking, BookingStatus, Event, User
from tests.helpers import create_event, event_payload


def test_admin_can_create_event_with_full_seat_inventory(client, admin_headers):
    payload = event_payload(code="evt-open-air")

    response = client.post("/api/events", json=payload, headers=admin_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["id"]
    assert body["code"] == "EVT-OPEN-AIR"
    assert body["seats_available"] == payload["total_seats"] == 10
    assert Decimal(str(body["ticket_price"])) == Decimal("25.00")
    assert body["category"] == "concert"


def test_non_admin_cannot_create_event(client, user_headers):
    response = client.post("/api/events", json=event_payload(), headers=user_headers)

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin privileges required"


def test_anonymous_cannot_create_event(client):
    response = client.post("/api/events", json=event_payload())

    assert response.status_code == 401


def test_duplicate_event_code_is_rejected_case_insensitively(client, admin_headers):
    create_event(client, admin_headers, code="EVT-DUP")

    response = client.post("/api/events", json=event_payload(code="evt-dup"), headers=admin_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code already exists"


@pytest.mark.parametrize(
    "overrides",
    [
        {"ticket_price": "-1.00"},
        {"ticket_price": "not-money"},
        {"total_seats": 0},
        {"category": "gala"},
        {
            "starts_at": (datetime.now(UTC) - timedelta(hours=1)).isoformat(),
        },
        {"name": ""},
    ],
)
def test_create_event_validation_errors(client, admin_headers, overrides):
    response = client.post("/api/events", json=event_payload(**overrides), headers=admin_headers)

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert detail


def test_update_event_rejects_past_start_time(client, admin_headers, db_session):
    event = create_event(client, admin_headers)
    past_start = (datetime.now(UTC) - timedelta(hours=1)).isoformat()

    response = client.put(
        f"/api/events/{event['id']}",
        json={"starts_at": past_start},
        headers=admin_headers,
    )

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list)
    assert detail
    db_session.expire_all()
    assert db_session.get(Event, event["id"]).starts_at == datetime.fromisoformat(
        event["starts_at"].replace("Z", "+00:00")
    )


def test_admin_can_update_event_fields(client, admin_headers):
    event = create_event(client, admin_headers, code="EVT-EDIT")

    response = client.put(
        f"/api/events/{event['id']}",
        json={
            "name": "Renamed",
            "venue": "New Hall",
            "category": "theatre",
            "ticket_price": "30.50",
        },
        headers=admin_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Renamed"
    assert body["venue"] == "New Hall"
    assert body["category"] == "theatre"
    assert Decimal(str(body["ticket_price"])) == Decimal("30.50")
    assert body["code"] == "EVT-EDIT"


def test_update_cannot_steal_another_events_code(client, admin_headers):
    create_event(client, admin_headers, code="EVT-FIRST")
    second = create_event(client, admin_headers, code="EVT-SECOND")

    response = client.put(
        f"/api/events/{second['id']}", json={"code": "evt-first"}, headers=admin_headers
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code already exists"


def test_update_can_keep_its_own_code(client, admin_headers):
    event = create_event(client, admin_headers, code="EVT-KEEP")

    response = client.put(
        f"/api/events/{event['id']}",
        json={"code": "evt-keep", "name": "Still Mine"},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["code"] == "EVT-KEEP"


def test_update_unknown_event_is_404(client, admin_headers):
    response = client.put("/api/events/999999", json={"name": "Nope"}, headers=admin_headers)

    assert response.status_code == 404


def test_reducing_total_seats_below_booked_seats_is_rejected(client, admin_headers, db_session):
    event = create_event(client, admin_headers, total_seats=10)
    row = db_session.get(Event, event["id"])
    row.seats_available = 8  # simulate two seats already sold
    db_session.commit()

    response = client.put(
        f"/api/events/{event['id']}", json={"total_seats": 1}, headers=admin_headers
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Cannot reduce total seats below booked seats"

    db_session.expire_all()
    assert db_session.get(Event, event["id"]).total_seats == 10


def test_reducing_total_seats_keeps_seats_available_consistent(client, admin_headers, db_session):
    event = create_event(client, admin_headers, total_seats=10)
    row = db_session.get(Event, event["id"])
    row.seats_available = 8
    db_session.commit()

    response = client.put(
        f"/api/events/{event['id']}", json={"total_seats": 5}, headers=admin_headers
    )

    assert response.status_code == 200
    assert response.json()["total_seats"] == 5
    assert response.json()["seats_available"] == 3


def test_admin_can_delete_event(client, admin_headers, db_session):
    event = create_event(client, admin_headers)

    response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert response.status_code == 204
    assert db_session.get(Event, event["id"]) is None


def test_delete_unknown_event_is_404(client, admin_headers):
    response = client.delete("/api/events/999999", headers=admin_headers)

    assert response.status_code == 404


def test_delete_event_with_confirmed_bookings_is_rejected(client, admin_headers, db_session):
    event = create_event(client, admin_headers)
    user = db_session.query(User).first()
    db_session.add(
        Booking(
            user_id=user.id,
            event_id=event["id"],
            tickets=1,
            total_price=Decimal("25.00"),
            status=BookingStatus.CONFIRMED,
        )
    )
    db_session.commit()

    response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Cannot delete event with confirmed bookings"
    assert db_session.get(Event, event["id"]) is not None
