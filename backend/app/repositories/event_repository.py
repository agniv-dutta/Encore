"""Data access for events."""

from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models import Booking, BookingStatus, Event
from app.schemas.event import EventSearchParams


class EventRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, event_id: int) -> Event | None:
        return self.db.get(Event, event_id)

    def get_by_code(self, code: str) -> Event | None:
        return self.db.scalar(select(Event).where(func.upper(Event.code) == code.strip().upper()))

    def add(self, event: Event) -> Event:
        self.db.add(event)
        self.db.flush()
        return event

    def delete(self, event: Event) -> None:
        self.db.delete(event)

    def has_confirmed_bookings(self, event_id: int) -> bool:
        count = self.db.scalar(
            select(func.count())
            .select_from(Booking)
            .where(
                Booking.event_id == event_id,
                Booking.status == BookingStatus.CONFIRMED,
            )
        )
        return bool(count)

    def add_seats(self, event_id: int, seats: int, now: datetime) -> bool:
        result = self.db.execute(
            update(Event)
            .where(Event.id == event_id, Event.starts_at > now)
            .values(
                total_seats=Event.total_seats + seats,
                seats_available=Event.seats_available + seats,
            )
            .execution_options(synchronize_session=False)
        )
        return result.rowcount == 1

    def restore_seats(self, event_id: int, seats: int) -> bool:
        result = self.db.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats)
            .execution_options(synchronize_session=False)
        )
        return result.rowcount == 1

    def list_upcoming(self, now: datetime, offset: int, limit: int) -> list[Event]:
        stmt = (
            select(Event)
            .where(Event.starts_at > now)
            .order_by(Event.starts_at.asc(), Event.id.asc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(stmt))

    def count_upcoming(self, now: datetime) -> int:
        return (
            self.db.scalar(select(func.count()).select_from(Event).where(Event.starts_at > now))
            or 0
        )

    def search(self, params: EventSearchParams, offset: int, limit: int) -> list[Event]:
        stmt = (
            select(Event)
            .where(*self._search_filters(params))
            .order_by(Event.starts_at.asc(), Event.id.asc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(stmt))

    def count_search(self, params: EventSearchParams) -> int:
        return (
            self.db.scalar(
                select(func.count()).select_from(Event).where(*self._search_filters(params))
            )
            or 0
        )

    @staticmethod
    def _search_filters(params: EventSearchParams) -> list:
        # Build the WHERE clause incrementally so filters compose freely.
        filters = []
        if params.q:
            filters.append(func.lower(Event.name).contains(params.q.strip().lower()))
        if params.venue:
            filters.append(func.lower(Event.venue) == params.venue.strip().lower())
        if params.category is not None:
            filters.append(Event.category == params.category)
        if params.date_from is not None:
            filters.append(Event.starts_at >= params.date_from)
        if params.date_to is not None:
            filters.append(Event.starts_at <= params.date_to)
        if params.min_price is not None:
            filters.append(Event.ticket_price >= params.min_price)
        if params.max_price is not None:
            filters.append(Event.ticket_price <= params.max_price)
        return filters
