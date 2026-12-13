"""RED tests for a user's bookings and cancellation rules."""

from datetime import datetime
from decimal import Decimal

from freezegun import freeze_time

from app.core.config import get_settings
from app.models import Booking, Event
from tests.helpers import (
    auth_headers,
    create_event,
    login_user,
    register_user,
)


def _register_and_login(client, email: str) -> dict[str, str]:
    register_user(client, email)
    return auth_headers(login_user(client, email))


def test_get_my_bookings_returns_only_caller_bookings_newest_first_with_event_summary(
    client,
):
    with freeze_time("2026-01-01 12:00:00"):
        admin_email = get_settings().admin_email
        register_user(client, admin_email, full_name="Admin")
        user_headers = _register_and_login(client, "bookings-owner@example.com")
        other_headers = _register_and_login(client, "bookings-other@example.com")
        admin_headers = auth_headers(login_user(client, admin_email))
        first_event = create_event(
            client,
            admin_headers,
            name="First Event",
            venue="First Venue",
        )
        second_event = create_event(
            client,
            admin_headers,
            name="Second Event",
            venue="Second Venue",
        )
        other_event = create_event(
            client,
            admin_headers,
            name="Other Event",
            venue="Other Venue",
        )
        first_booking = client.post(
            f"/api/events/{first_event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        ).json()
        client.post(
            f"/api/events/{other_event['id']}/book",
            json={"tickets": 1},
            headers=other_headers,
        )

    with freeze_time("2026-01-02 12:00:00"):
        user_headers = auth_headers(login_user(client, "bookings-owner@example.com"))
        second_booking = client.post(
            f"/api/events/{second_event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        ).json()
        response = client.get("/api/bookings/me", headers=user_headers)
        other_headers = auth_headers(login_user(client, "bookings-other@example.com"))
        other_response = client.get("/api/bookings/me", headers=other_headers)

    assert response.status_code == 200
    bookings = response.json()
    assert [booking["id"] for booking in bookings] == [
        second_booking["id"],
        first_booking["id"],
    ]
    assert all(booking["can_cancel"] is True for booking in bookings)
    assert bookings[0]["event"]["name"] == "Second Event"
    assert bookings[0]["event"]["venue"] == "Second Venue"
    assert bookings[0]["event"]["category"] == "concert"
    assert datetime.fromisoformat(bookings[0]["event"]["starts_at"]).tzinfo is not None
    assert other_response.status_code == 200
    assert len(other_response.json()) == 1
    assert other_response.json()[0]["event"]["name"] == "Other Event"


def test_get_my_bookings_requires_authentication(client):
    response = client.get("/api/bookings/me")

    assert response.status_code == 401


def test_cancel_booking_checks_owner_and_unknown_id_without_mutating_state(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=3)
    booking_response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    booking = booking_response.json()
    other_headers = _register_and_login(client, "booking-outsider@example.com")

    forbidden = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=other_headers,
    )
    missing = client.post(
        "/api/bookings/999999/cancel",
        headers=user_headers,
    )

    assert forbidden.status_code == 403
    assert forbidden.json()["detail"]
    assert missing.status_code == 404
    assert missing.json()["detail"] == "Booking not found"
    assert db_session.get(Event, event["id"]).seats_available == 2
    saved_booking = db_session.get(Booking, booking["id"])
    assert saved_booking.status.value == "confirmed"


def test_cancel_booking_restores_seats_and_rejects_duplicate_cancel(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=3)
    booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    ).json()

    cancelled = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=user_headers,
    )
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()["status"] == "cancelled"
    saved_booking = db_session.get(Booking, booking["id"])
    assert saved_booking.status.value == "cancelled"
    assert db_session.get(Event, event["id"]).seats_available == 3

    duplicate = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=user_headers,
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"]
    assert db_session.get(Event, event["id"]).seats_available == 3
    assert saved_booking.status.value == "cancelled"
    assert saved_booking.total_price == Decimal(booking["total_price"])


def test_cancel_booking_after_event_start_is_rejected_without_state_change(client, db_session):
    with freeze_time("2026-01-01 12:00:00"):
        admin_email = get_settings().admin_email
        register_user(client, admin_email, full_name="Admin")
        user_headers = _register_and_login(client, "late-cancel-user@example.com")
        admin_headers = auth_headers(login_user(client, admin_email))
        event = create_event(
            client,
            admin_headers,
            starts_at="2026-01-02T12:00:00+00:00",
            total_seats=2,
        )
        booking = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        ).json()

    with freeze_time("2026-01-03 12:00:00"):
        user_headers = auth_headers(login_user(client, "late-cancel-user@example.com"))
        response = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user_headers,
        )

    assert response.status_code == 409
    assert response.json()["detail"]
    assert db_session.get(Event, event["id"]).seats_available == 1
    assert db_session.get(Booking, booking["id"]).status.value == "confirmed"
