"""Tests for booking creation and seat-inventory rules."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from freezegun import freeze_time
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db, make_engine
from app.main import create_app
from app.models import Booking, Event, User
from tests.helpers import (
    auth_headers,
    create_event,
    login_user,
    register_user,
)


def _booking_count(db_session) -> int:
    return len(db_session.scalars(select(Booking)).all())


def test_booking_persists_price_snapshot_and_decrements_seats(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=5, ticket_price="12.50")

    response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )

    assert response.status_code == 201, response.text
    body = response.json()
    booking = db_session.scalar(select(Booking))
    assert booking is not None
    assert body["id"] == booking.id
    assert booking.event_id == event["id"]
    assert booking.user_id == db_session.scalar(
        select(User.id).where(User.email == "regular.user@example.com")
    )
    assert booking.tickets == 2
    assert booking.total_price == Decimal("25.00")
    assert booking.status.value == "confirmed"
    assert body["status"] == "confirmed"
    assert body["total_price"] == "25.00"
    assert booking.booked_at.tzinfo == UTC
    assert db_session.get(Event, event["id"]).seats_available == 3

    update = client.put(
        f"/api/events/{event['id']}",
        json={"ticket_price": "30.00"},
        headers=admin_headers,
    )
    assert update.status_code == 200, update.text
    assert booking.total_price == Decimal("25.00")


@pytest.mark.parametrize(
    "payload",
    [{"tickets": 0}, {"tickets": -1}, {"tickets": 1.5}, {"tickets": "abc"}, {}],
)
def test_invalid_ticket_count_does_not_change_inventory_or_create_booking(
    client, admin_headers, user_headers, db_session, payload
):
    event = create_event(client, admin_headers, total_seats=4)

    response = client.post(
        f"/api/events/{event['id']}/book",
        json=payload,
        headers=user_headers,
    )

    assert response.status_code == 422
    assert response.json()["detail"]
    assert db_session.get(Event, event["id"]).seats_available == 4
    assert _booking_count(db_session) == 0


def test_booking_more_than_available_seats_leaves_state_unchanged(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=2)

    response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    )

    assert response.status_code == 409
    assert response.json()["detail"]
    assert db_session.get(Event, event["id"]).seats_available == 2
    assert _booking_count(db_session) == 0


def test_booking_exactly_remaining_seats_sells_out_event(
    client, admin_headers, user_headers, db_session
):
    event = create_event(client, admin_headers, total_seats=3)

    first = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert first.status_code == 201, first.text

    second = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert second.status_code == 201, second.text
    assert db_session.get(Event, event["id"]).seats_available == 0

    sold_out = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert sold_out.status_code == 409
    assert db_session.get(Event, event["id"]).seats_available == 0
    assert _booking_count(db_session) == 2


def test_booking_unknown_event_returns_404_without_creating_booking(
    client, user_headers, db_session
):
    response = client.post(
        "/api/events/999999/book",
        json={"tickets": 1},
        headers=user_headers,
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"
    assert _booking_count(db_session) == 0


def test_booking_requires_authentication(client, admin_headers, db_session):
    event = create_event(client, admin_headers)

    response = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
    )

    assert response.status_code == 401
    assert db_session.get(Event, event["id"]).seats_available == event["total_seats"]
    assert _booking_count(db_session) == 0


def test_booking_rejects_event_that_has_started(client, db_session):
    with freeze_time("2026-01-01 12:00:00"):
        admin_email = get_settings().admin_email
        register_user(client, admin_email, full_name="Admin")
        register_user(client, "booking-user@example.com")
        admin_headers = auth_headers(login_user(client, admin_email))
        event = create_event(
            client,
            admin_headers,
            starts_at="2026-01-02T12:00:00+00:00",
            total_seats=2,
        )

    with freeze_time("2026-01-03 12:00:00"):
        user_headers = auth_headers(login_user(client, "booking-user@example.com"))
        response = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        )

    assert response.status_code == 409
    assert response.json()["detail"]
    assert db_session.get(Event, event["id"]).seats_available == 2
    assert _booking_count(db_session) == 0


def test_concurrent_bookings_cannot_oversell_last_seat(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path / 'booking-race.db'}")
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    app = create_app()

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as setup_client:
            admin_email = get_settings().admin_email
            register_user(setup_client, admin_email, full_name="Admin")
            register_user(setup_client, "race-user@example.com")
            admin_headers = auth_headers(login_user(setup_client, admin_email))
            user_headers = auth_headers(login_user(setup_client, "race-user@example.com"))
            event = create_event(setup_client, admin_headers, total_seats=1)

        def book_last_seat():
            with TestClient(app) as concurrent_client:
                return concurrent_client.post(
                    f"/api/events/{event['id']}/book",
                    json={"tickets": 1},
                    headers=user_headers,
                )

        with ThreadPoolExecutor(max_workers=2) as executor:
            responses = list(executor.map(lambda _: book_last_seat(), range(2)))

        assert sorted(response.status_code for response in responses) == [201, 409]
        with session_factory() as db_session:
            assert db_session.get(Event, event["id"]).seats_available == 0
            assert len(db_session.scalars(select(Booking)).all()) == 1
    finally:
        engine.dispose()
