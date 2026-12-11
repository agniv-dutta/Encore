"""Seed a local database with an admin and demo event catalogue."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import Base, SessionLocal
from app.core.security import hash_password
from app.models import Category, Event, Role, User
from app.repositories.user_repository import UserRepository

SAMPLE_EVENTS = [
    (
        "ENCORE-CONCERT-01",
        "Symphony Under the Stars",
        "Grand Arena",
        Category.CONCERT,
        "45.00",
        500,
    ),
    ("ENCORE-CONCERT-02", "Indie Night Live", "The Foundry", Category.CONCERT, "32.50", 300),
    (
        "ENCORE-CONFERENCE-01",
        "Python Futures Summit",
        "Convention Hall",
        Category.CONFERENCE,
        "180.00",
        800,
    ),
    (
        "ENCORE-CONFERENCE-02",
        "Cloud Architecture Day",
        "Tech Center",
        Category.CONFERENCE,
        "125.00",
        450,
    ),
    ("ENCORE-SPORTS-01", "City Derby", "National Stadium", Category.SPORTS, "55.00", 1200),
    ("ENCORE-SPORTS-02", "Championship Finals", "Riverside Arena", Category.SPORTS, "95.00", 900),
    ("ENCORE-THEATRE-01", "The Midnight Players", "Royal Theatre", Category.THEATRE, "38.00", 350),
    ("ENCORE-THEATRE-02", "Modern Shakespeare", "Civic Theatre", Category.THEATRE, "42.00", 400),
    ("ENCORE-CONCERT-03", "Jazz at Blue Note", "Blue Note Hall", Category.CONCERT, "28.00", 250),
    ("ENCORE-SPORTS-03", "Summer Tennis Open", "City Courts", Category.SPORTS, "65.00", 600),
]


def seed_database(db: Session) -> None:
    """Create the demo admin and catalogue once, while preserving existing rows."""
    settings = get_settings()
    users = UserRepository(db)
    admin_email = settings.admin_email.strip().lower()
    admin = users.get_by_email(admin_email)
    if admin is None:
        db.add(
            User(
                email=admin_email,
                full_name="Encore Admin",
                password_hash=hash_password("admin-pass"),
                role=Role.ADMIN,
            )
        )

    now = datetime.now(UTC)
    for index, (code, name, venue, category, price, seats) in enumerate(SAMPLE_EVENTS):
        existing = db.scalar(select(Event).where(Event.code == code))
        if existing is not None:
            continue
        db.add(
            Event(
                code=code,
                name=name,
                venue=venue,
                category=category,
                starts_at=now + timedelta(days=7 + index),
                ticket_price=Decimal(price),
                total_seats=seats,
                seats_available=seats,
            )
        )
    db.commit()


if __name__ == "__main__":
    db = SessionLocal()
    try:
        Base.metadata.create_all(db.get_bind())
        seed_database(db)
        print("Seeded Encore demo data.")
    finally:
        db.close()
