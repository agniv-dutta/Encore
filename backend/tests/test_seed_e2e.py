"""Tests for the deterministic Playwright seed script."""

from datetime import UTC, datetime

import pytest
from sqlalchemy import select

from app.core.security import verify_password
from app.models import Booking, Category, Event, Role, User
from scripts.seed_e2e import (
    BOOKING_EVENT_CODE,
    LAST_SEATS_CODE,
    SOLD_OUT_CODE,
    STARTED_CODE,
    load_credentials,
    resolve_e2e_database_url,
    seed_e2e_database,
)


def test_requires_a_dedicated_database_url(monkeypatch):
    monkeypatch.delenv("E2E_DATABASE_URL", raising=False)

    with pytest.raises(RuntimeError, match="E2E_DATABASE_URL"):
        resolve_e2e_database_url()


def test_uses_the_configured_database_url(monkeypatch):
    monkeypatch.setenv("E2E_DATABASE_URL", "sqlite:///./custom-e2e.db")

    assert resolve_e2e_database_url() == "sqlite:///./custom-e2e.db"


def test_creates_accounts_catalogue_and_a_booking(db_session):
    credentials = seed_e2e_database(db_session)

    admin = db_session.scalar(select(User).where(User.email == credentials.admin_email))
    assert admin is not None
    assert admin.role is Role.ADMIN
    assert verify_password(credentials.admin_password, admin.password_hash)

    user = db_session.scalar(select(User).where(User.email == credentials.user_email))
    assert user is not None
    assert user.role is Role.USER
    assert verify_password(credentials.user_password, user.password_hash)

    now = datetime.now(UTC)
    upcoming = list(
        db_session.scalars(
            select(Event).where(Event.starts_at > now).order_by(Event.starts_at.asc())
        )
    )
    assert len(upcoming) == 8
    assert {event.category for event in upcoming} == set(Category)
    assert all(event.seats_available >= 0 for event in upcoming)

    sold_out = db_session.scalar(select(Event).where(Event.code == SOLD_OUT_CODE))
    assert sold_out is not None
    assert sold_out.starts_at > now
    assert sold_out.total_seats > 0
    assert sold_out.seats_available == 0

    last_seats = db_session.scalar(select(Event).where(Event.code == LAST_SEATS_CODE))
    assert last_seats is not None
    assert last_seats.starts_at > now
    assert last_seats.seats_available == 2

    started = db_session.scalar(select(Event).where(Event.code == STARTED_CODE))
    assert started is not None
    assert started.starts_at <= now

    bookings = list(db_session.scalars(select(Booking).where(Booking.user_id == user.id)))
    assert len(bookings) == 1
    booking = bookings[0]
    assert booking.event_id == db_session.scalar(
        select(Event.id).where(Event.code == BOOKING_EVENT_CODE)
    )
    assert booking.tickets == 2
    booked_event = db_session.get(Event, booking.event_id)
    assert booked_event is not None
    assert booking.total_price == booked_event.ticket_price * 2
    assert booked_event.seats_available == booked_event.total_seats - 2


def test_seed_is_idempotent_and_restores_inventory(db_session):
    first = seed_e2e_database(db_session)

    booked_event = db_session.scalar(select(Event).where(Event.code == BOOKING_EVENT_CODE))
    assert booked_event is not None
    booked_event.seats_available = 0
    db_session.commit()

    second = seed_e2e_database(db_session)

    assert second == first
    assert len(db_session.scalars(select(Event)).all()) == 9
    assert len(db_session.scalars(select(Booking)).all()) == 1
    refreshed = db_session.scalar(select(Event).where(Event.code == BOOKING_EVENT_CODE))
    assert refreshed is not None
    assert refreshed.seats_available == refreshed.total_seats - 2


def test_credentials_come_from_the_environment(monkeypatch, db_session):
    monkeypatch.setenv("E2E_ADMIN_EMAIL", "boss@example.com")
    monkeypatch.setenv("E2E_ADMIN_PASSWORD", "boss-secret")
    monkeypatch.setenv("E2E_USER_EMAIL", "reader@example.com")
    monkeypatch.setenv("E2E_USER_PASSWORD", "reader-secret")

    credentials = seed_e2e_database(db_session)

    assert credentials == load_credentials()
    assert credentials.admin_email == "boss@example.com"
    assert credentials.user_email == "reader@example.com"

    admin = db_session.scalar(select(User).where(User.email == "boss@example.com"))
    assert admin is not None
    assert verify_password("boss-secret", admin.password_hash)

    user = db_session.scalar(select(User).where(User.email == "reader@example.com"))
    assert user is not None
    assert verify_password("reader-secret", user.password_hash)
