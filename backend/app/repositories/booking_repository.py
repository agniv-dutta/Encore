"""Data access for ticket bookings and atomic seat reservations."""

from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import Booking, Event


class BookingRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def reserve_seats(self, event_id: int, tickets: int, now: datetime) -> bool:
        result = self.db.execute(
            update(Event)
            .where(
                Event.id == event_id,
                Event.seats_available >= tickets,
                Event.starts_at > now,
            )
            .values(seats_available=Event.seats_available - tickets)
            .execution_options(synchronize_session=False)
        )
        return result.rowcount == 1

    def get_inventory(self, event_id: int) -> tuple[datetime, int] | None:
        result = self.db.execute(
            select(Event.starts_at, Event.seats_available).where(Event.id == event_id)
        ).one_or_none()
        return (result.starts_at, result.seats_available) if result is not None else None

    def add(self, booking: Booking) -> None:
        self.db.add(booking)
