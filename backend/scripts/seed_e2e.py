"""Deterministic data for the Playwright journeys.

This script owns its target database, so it refuses to run without an explicit
``E2E_DATABASE_URL``. It wipes bookings and events on every run, then rebuilds
the catalogue with clock-relative times. That keeps every spec independent and
resets inventory after a test books or cancels tickets::

    E2E_DATABASE_URL=sqlite:///./e2e.db python -m scripts.seed_e2e

Credentials come from ``E2E_ADMIN_*`` / ``E2E_USER_*`` environment variables.
"""

import os
from dataclasses import dataclass
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete
from sqlalchemy.orm import Session, sessionmaker

# Seeding does not touch auth, so standalone runs should not require a .env.
os.environ.setdefault("JWT_SECRET", "e2e-seed-placeholder-secret-at-least-32")

from app.core.database import Base, make_engine  # noqa: E402
from app.core.security import hash_password, verify_password  # noqa: E402
from app.core.time import utcnow  # noqa: E402
from app.models import Booking, Category, Event, Role, User  # noqa: E402
from app.repositories.booking_repository import BookingRepository  # noqa: E402
from app.repositories.event_repository import EventRepository  # noqa: E402
from app.repositories.user_repository import UserRepository  # noqa: E402

DEFAULT_ADMIN_EMAIL = "e2e-admin@encore.dev"
DEFAULT_ADMIN_PASSWORD = "e2e-admin-pass"
DEFAULT_USER_EMAIL = "e2e-reader@encore.dev"
DEFAULT_USER_PASSWORD = "e2e-user-pass"

# (code, name, venue, category, price, seats, days from now)
UPCOMING_EVENTS = [
    (
        "E2E-CONCERT-01",
        "Brass at the Foundry",
        "The Foundry",
        Category.CONCERT,
        "24.00",
        500,
        2,
    ),
    (
        "E2E-CONFERENCE-01",
        "Shipping Fast Summit",
        "Exchange Hall",
        Category.CONFERENCE,
        "180.00",
        300,
        3,
    ),
    (
        "E2E-SPORTS-01",
        "City Derby Night",
        "National Stadium",
        Category.SPORTS,
        "55.00",
        1200,
        4,
    ),
    ("E2E-THEATRE-01", "The Understudy", "Royal Theatre", Category.THEATRE, "38.00", 200, 5),
    (
        "E2E-CONCERT-02",
        "Late Set Quartet",
        "Blue Note Hall",
        Category.CONCERT,
        "28.00",
        250,
        6,
    ),
    (
        "E2E-SPORTS-02",
        "Riverside Finals",
        "Riverside Arena",
        Category.SPORTS,
        "95.00",
        900,
        7,
    ),
]

BOOKING_EVENT_CODE = UPCOMING_EVENTS[0][0]
SOLD_OUT_CODE = "E2E-SOLDOUT-01"
LAST_SEATS_CODE = "E2E-LAST-SEATS-01"
STARTED_CODE = "E2E-STARTED-01"

BOOKING_TICKETS = 2


@dataclass(frozen=True)
class E2ECredentials:
    admin_email: str
    admin_password: str
    user_email: str
    user_password: str


def load_credentials() -> E2ECredentials:
    """Read the known E2E logins, falling back to the documented defaults."""
    return E2ECredentials(
        admin_email=os.environ.get("E2E_ADMIN_EMAIL", DEFAULT_ADMIN_EMAIL).strip().lower(),
        admin_password=os.environ.get("E2E_ADMIN_PASSWORD", DEFAULT_ADMIN_PASSWORD),
        user_email=os.environ.get("E2E_USER_EMAIL", DEFAULT_USER_EMAIL).strip().lower(),
        user_password=os.environ.get("E2E_USER_PASSWORD", DEFAULT_USER_PASSWORD),
    )


def resolve_e2e_database_url() -> str:
    """Return the dedicated E2E database URL or refuse to run."""
    url = os.environ.get("E2E_DATABASE_URL", "").strip()
    if not url:
        raise RuntimeError(
            "E2E_DATABASE_URL must point at a dedicated e2e database; "
            "the seed script wipes bookings and events."
        )
    return url


def _upsert_user(
    db: Session,
    *,
    email: str,
    password: str,
    full_name: str,
    role: Role,
) -> User:
    users = UserRepository(db)
    user = users.get_by_email(email)
    if user is None:
        user = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role=role,
        )
        db.add(user)
    else:
        user.full_name = full_name
        user.role = role
        if not verify_password(password, user.password_hash):
            user.password_hash = hash_password(password)
    db.flush()
    return user


def _event_start(now: datetime, days: int) -> datetime:
    base = now + timedelta(days=days)
    return base.replace(hour=19, minute=30, second=0, microsecond=0)


def seed_e2e_database(
    db: Session,
    *,
    now: datetime | None = None,
    credentials: E2ECredentials | None = None,
) -> E2ECredentials:
    """Rebuild the deterministic E2E catalogue, users and starter booking."""
    clock = now or utcnow()
    creds = credentials or load_credentials()

    # This database belongs to E2E; start from a clean slate so counts, codes
    # and inventory are identical on every run.
    db.execute(delete(Booking))
    db.execute(delete(Event))
    db.flush()

    _upsert_user(
        db,
        email=creds.admin_email,
        password=creds.admin_password,
        full_name="E2E Admin",
        role=Role.ADMIN,
    )
    user = _upsert_user(
        db,
        email=creds.user_email,
        password=creds.user_password,
        full_name="E2E Reader",
        role=Role.USER,
    )

    events = EventRepository(db)
    by_code: dict[str, Event] = {}

    for code, name, venue, category, price, seats, days in UPCOMING_EVENTS:
        by_code[code] = events.add(
            Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=_event_start(clock, days),
                ticket_price=Decimal(price),
                total_seats=seats,
                seats_available=seats,
            )
        )

    by_code[SOLD_OUT_CODE] = events.add(
        Event(
            code=SOLD_OUT_CODE,
            name="Sold Out Symphony",
            venue="Grand Arena",
            category=Category.CONCERT,
            starts_at=_event_start(clock, 10),
            ticket_price=Decimal("72.00"),
            total_seats=40,
            seats_available=0,
        )
    )
    by_code[LAST_SEATS_CODE] = events.add(
        Event(
            code=LAST_SEATS_CODE,
            name="Last Two Seats",
            venue="Civic Theatre",
            category=Category.THEATRE,
            starts_at=_event_start(clock, 11),
            ticket_price=Decimal("64.00"),
            total_seats=20,
            seats_available=2,
        )
    )
    # The create API rightly rejects past events, so the started fixture is
    # inserted straight through the repository.
    by_code[STARTED_CODE] = events.add(
        Event(
            code=STARTED_CODE,
            name="Doors Closed Revue",
            venue="Old Vic",
            category=Category.THEATRE,
            starts_at=clock - timedelta(hours=3),
            ticket_price=Decimal("30.00"),
            total_seats=50,
            seats_available=50,
        )
    )

    booked_event = by_code[BOOKING_EVENT_CODE]
    bookings = BookingRepository(db)
    if not bookings.reserve_seats(booked_event.id, BOOKING_TICKETS, clock):
        raise RuntimeError(f"Unable to reserve seats for {BOOKING_EVENT_CODE}")
    bookings.add(
        Booking(
            user_id=user.id,
            event_id=booked_event.id,
            tickets=BOOKING_TICKETS,
            total_price=booked_event.ticket_price * BOOKING_TICKETS,
            booked_at=clock,
        )
    )

    db.commit()
    # reserve_seats writes through a bulk UPDATE, so refresh the identity map.
    db.expire_all()
    return creds


def main() -> None:
    database_url = resolve_e2e_database_url()
    engine = make_engine(database_url)
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)()
    try:
        credentials = seed_e2e_database(session)
    finally:
        session.close()
        engine.dispose()
    print(f"Seeded E2E data. Admin: {credentials.admin_email} / User: {credentials.user_email}")


if __name__ == "__main__":
    main()
