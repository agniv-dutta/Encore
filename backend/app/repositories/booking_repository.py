"""Data access for ticket bookings and atomic seat reservations."""

from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models import Booking, BookingStatus, Event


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

    def list_for_user(self, user_id: int) -> list[Booking]:
        statement = (
            select(Booking)
            .options(joinedload(Booking.event))
            .where(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(self.db.scalars(statement))

    def get_for_cancellation(self, booking_id: int) -> Booking | None:
        statement = (
            select(Booking).options(joinedload(Booking.event)).where(Booking.id == booking_id)
        )
        return self.db.scalar(statement)

    def mark_cancelled(self, booking_id: int, user_id: int) -> bool:
        result = self.db.execute(
            update(Booking)
            .where(
                Booking.id == booking_id,
                Booking.user_id == user_id,
                Booking.status == BookingStatus.CONFIRMED,
            )
            .values(status=BookingStatus.CANCELLED)
            .execution_options(synchronize_session=False)
        )
        return result.rowcount == 1
