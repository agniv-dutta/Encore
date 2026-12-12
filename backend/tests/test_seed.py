"""Tests for repeatable demo-data seeding."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import verify_password
from app.core.time import utcnow
from app.models import Category, Event, Role, User
from scripts.seed import seed_database


def test_seed_creates_demo_users_and_fourteen_sample_events(db_session: Session):
    seed_database(db_session)

    settings = get_settings()
    admin = db_session.scalar(select(User).where(User.email == settings.admin_email))
    assert admin is not None
    assert admin.role is Role.ADMIN
    assert verify_password(settings.seed_admin_password, admin.password_hash)
    normal_user = db_session.scalar(select(User).where(User.role == Role.USER))
    assert normal_user is not None
    assert normal_user.email == settings.seed_user_email
    assert verify_password(settings.seed_user_password, normal_user.password_hash)

    events = db_session.scalars(select(Event)).all()
    assert len(events) == 14
    assert {event.category for event in events} == set(Category)
    assert min(event.ticket_price for event in events) == 0
    assert max(event.ticket_price for event in events) >= 500

    by_code = {event.code: event for event in events}
    assert by_code["DEMO-SOLD-OUT"].seats_available == 0
    assert by_code["DEMO-LAST-CALL"].seats_available == 2
    assert by_code["DEMO-DOORS-CLOSED"].starts_at < utcnow()
    assert len(by_code["DEMO-LONG-NAME"].name) > 100
    assert len(by_code["DEMO-LONG-NAME"].venue) > 100


def test_seed_is_idempotent(db_session):
    seed_database(db_session)
    seed_database(db_session)

    assert len(db_session.scalars(select(User)).all()) >= 1
    assert len(db_session.scalars(select(Event)).all()) == 14
