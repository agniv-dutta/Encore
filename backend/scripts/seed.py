"""Seed a local database with repeatable Billposter demo data."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import Base, SessionLocal
from app.core.security import hash_password
from app.models import Category, Event, Role, User
from app.repositories.event_repository import EventRepository
from app.repositories.user_repository import UserRepository

SAMPLE_EVENTS = [
    (
        "MUM-CON-001",
        "Monsoon Raga at the Gateway",
        "NCPA, Nariman Point",
        Category.CONCERT,
        "0.00",
        500,
        3,
        19,
        30,
    ),
    (
        "MUM-CON-002",
        "Indie Night at the Foundry",
        "The Foundry, Lower Parel",
        Category.CONCERT,
        "850.00",
        300,
        8,
        21,
        15,
    ),
    (
        "MUM-CON-003",
        "Jazz Above the City",
        "antiSOCIAL, Khar",
        Category.CONCERT,
        "1500.00",
        250,
        15,
        20,
        0,
    ),
    (
        "MUM-CON-004",
        "Colaba Comedy Club Live",
        "The Cuckoo Club, Bandra",
        Category.CONCERT,
        "950.00",
        180,
        21,
        20,
        30,
    ),
    (
        "MUM-CNF-001",
        "Mumbai Product and Design Forum",
        "Jio World Convention Centre",
        Category.CONFERENCE,
        "12500.00",
        800,
        12,
        10,
        0,
    ),
    (
        "MUM-CNF-002",
        "Cloud Systems Exchange",
        "Taj Lands End, Bandra",
        Category.CONFERENCE,
        "4500.00",
        450,
        28,
        10,
        0,
    ),
    (
        "MUM-CNF-003",
        (
            "An Uncommonly Long Evening of Songs, Stories, Sea Air, Small Miracles and the "
            "Many Other "
            "Things We Found Along the Way"
        ),
        (
            "The Grand Ballroom at the Historic Harbour View Hotel and Cultural Centre, "
            "overlooking "
            "the old harbour promenade"
        ),
        Category.CONFERENCE,
        "2200.00",
        140,
        70,
        10,
        0,
    ),
    (
        "MUM-SPT-001",
        "Mumbai City Derby",
        "Wankhede Stadium",
        Category.SPORTS,
        "1200.00",
        1200,
        5,
        18,
        0,
    ),
    (
        "MUM-SPT-002",
        "Harbour City Tennis Open",
        "Mahalaxmi Racecourse Courts",
        Category.SPORTS,
        "3200.00",
        900,
        33,
        18,
        0,
    ),
    (
        "MUM-SPT-003",
        "Evening Cricket at Brabourne",
        "Brabourne Stadium",
        Category.SPORTS,
        "5000.00",
        600,
        45,
        18,
        0,
    ),
    (
        "MUM-THR-001",
        "The Midnight Players",
        "Prithvi Theatre, Juhu",
        Category.THEATRE,
        "650.00",
        350,
        40,
        20,
        0,
    ),
    (
        "MUM-THR-002",
        "A Room of One's Own",
        "Royal Opera House Mumbai",
        Category.THEATRE,
        "2400.00",
        400,
        85,
        19,
        30,
    ),
    (
        "MUM-THR-003",
        "The Last Local: A Musical",
        "NCPA Experimental Theatre",
        Category.THEATRE,
        "1800.00",
        220,
        18,
        20,
        0,
    ),
]

STARTED_EVENT = (
    "MUM-THR-004",
    "The Blue Umbrella Matinee",
    "Prithvi Theatre, Juhu",
    Category.THEATRE,
    "400.00",
    160,
    15,
    0,
)


def seed_database(db: Session) -> tuple[int, int]:
    """Add missing demo users/events, matching existing rows by email and event code."""
    settings = get_settings()
    users = UserRepository(db)
    events = EventRepository(db)
    created_users = 0
    created_events = 0

    seed_users = (
        (settings.admin_email, "Encore Stage Manager", settings.seed_admin_password, Role.ADMIN),
        (
            settings.seed_user_email,
            "Encore Box Office Guest",
            settings.seed_user_password,
            Role.USER,
        ),
    )
    for email, full_name, password, role in seed_users:
        if users.get_by_email(email) is None:
            users.add(
                User(
                    email=email,
                    full_name=full_name,
                    password_hash=hash_password(password),
                    role=role,
                )
            )
            created_users += 1

    now = datetime.now(UTC)
    for code, name, venue, category, price, seats, days, hour, minute in SAMPLE_EVENTS:
        if events.get_by_code(code) is not None:
            continue
        starts_at = (now + timedelta(days=days)).replace(
            hour=hour, minute=minute, second=0, microsecond=0
        )
        events.add(
            Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=starts_at,
                ticket_price=Decimal(price),
                total_seats=seats,
                seats_available=0
                if code == "MUM-THR-003"
                else 2
                if code == "MUM-CON-004"
                else seats,
            )
        )
        created_events += 1

    code, name, venue, category, price, seats, hour, minute = STARTED_EVENT
    if events.get_by_code(code) is None:
        # The repository intentionally permits historical events; the public API does not.
        events.add(
            Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=(now - timedelta(days=1)).replace(
                    hour=hour, minute=minute, second=0, microsecond=0
                ),
                ticket_price=Decimal(price),
                total_seats=seats,
                seats_available=seats,
            )
        )
        created_events += 1

    db.commit()
    return created_users, created_events


if __name__ == "__main__":
    db = SessionLocal()
    try:
        Base.metadata.create_all(db.get_bind())
        user_count, event_count = seed_database(db)
        print(f"Created {user_count} demo users and {event_count} demo events.")
    finally:
        db.close()
