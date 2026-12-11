"""Tests for repeatable demo-data seeding."""

from scripts.seed import seed_database
from sqlalchemy import select

from app.core.config import get_settings
from app.models import Category, Event, Role, User


def test_seed_creates_admin_and_ten_sample_events(db_session):
    seed_database(db_session)

    admin = db_session.scalar(select(User).where(User.email == get_settings().admin_email))
    assert admin is not None
    assert admin.role is Role.ADMIN

    events = db_session.scalars(select(Event)).all()
    assert len(events) == 10
    assert {event.category for event in events} == set(Category)


def test_seed_is_idempotent(db_session):
    seed_database(db_session)
    seed_database(db_session)

    assert len(db_session.scalars(select(User)).all()) >= 1
    assert len(db_session.scalars(select(Event)).all()) == 10
