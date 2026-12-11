"""RED tests for the persistence layer: constraints, defaults and relationships."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError

from app.models import Booking, BookingStatus, Category, Event, Role, User


def _event(**overrides) -> Event:
    data = {
        "code": "evt-100",
        "name": "PyCon",
        "venue": "Berlin",
        "category": Category.CONFERENCE,
        "starts_at": datetime.now(timezone.utc) + timedelta(days=10),
        "ticket_price": Decimal("49.99"),
        "total_seats": 100,
        "seats_available": 100,
    }
    data.update(overrides)
    return Event(**data)


def _user(**overrides) -> User:
    data = {
        "email": "Alice@Example.com",
        "full_name": "Alice",
        "password_hash": "not-a-real-hash",
    }
    data.update(overrides)
    return User(**data)


def test_user_defaults_and_email_is_lowercased(db_session):
    user = _user()
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    assert user.id is not None
    assert user.email == "alice@example.com"
    assert user.role is Role.USER
    assert user.created_at.tzinfo is not None


def test_user_email_is_unique(db_session):
    db_session.add(_user())
    db_session.commit()

    db_session.add(_user(email="ALICE@example.com"))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_event_fields_defaults_and_normalisation(db_session):
    event = _event()
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)

    assert event.id is not None
    assert event.code == "EVT-100"
    assert event.category is Category.CONFERENCE
    assert event.ticket_price == Decimal("49.99")
    assert isinstance(event.ticket_price, Decimal)
    assert event.seats_available == 100
    assert event.created_at.tzinfo is not None


def test_event_code_is_unique(db_session):
    db_session.add(_event())
    db_session.commit()

    db_session.add(_event(code="EVT-100", name="Other"))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_event_check_constraints_reject_invalid_seat_counts(db_session):
    db_session.add(_event(seats_available=-1))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    db_session.add(_event(seats_available=101, total_seats=100))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_booking_relationships_and_defaults(db_session):
    user = _user()
    event = _event()
    db_session.add_all([user, event])
    db_session.commit()

    booking = Booking(
        user=user,
        event=event,
        tickets=2,
        total_price=Decimal("99.98"),
    )
    db_session.add(booking)
    db_session.commit()
    db_session.refresh(booking)

    assert booking.id is not None
    assert booking.status is BookingStatus.CONFIRMED
    assert booking.booked_at.tzinfo is not None
    assert booking.user is user
    assert booking.event is event
    assert booking in user.bookings
    assert booking in event.bookings


def test_booking_tickets_check_constraint(db_session):
    user = _user()
    event = _event()
    db_session.add_all([user, event])
    db_session.commit()

    db_session.add(
        Booking(user=user, event=event, tickets=0, total_price=Decimal("0.00"))
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()
