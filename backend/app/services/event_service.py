"""Event rules: unique codes, inventory consistency and safe deletion."""

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.core.time import utcnow
from app.models import Event
from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreate, EventList, EventSearchParams, EventUpdate
from app.schemas.event_seats import EventAddSeats


class EventService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.events = EventRepository(db)

    def create(self, payload: EventCreate) -> Event:
        """Create an event after enforcing the unique event-code rule."""
        if self.events.get_by_code(payload.code):
            raise ConflictError("Event code already exists")

        event = Event(
            code=payload.code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category,
            starts_at=payload.starts_at,
            ticket_price=payload.ticket_price,
            total_seats=payload.total_seats,
            seats_available=payload.total_seats,
        )
        self.events.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def update(self, event_id: int, payload: EventUpdate) -> Event:
        """Apply a partial event update while preserving seat inventory."""
        event = self.events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")

        changes = payload.model_dump(exclude_unset=True)

        new_code = changes.pop("code", None)
        if new_code is not None and new_code != event.code:
            other = self.events.get_by_code(new_code)
            if other is not None and other.id != event.id:
                raise ConflictError("Event code already exists")
            event.code = new_code

        new_total = changes.pop("total_seats", None)
        if new_total is not None and new_total != event.total_seats:
            booked = event.total_seats - event.seats_available
            if booked > new_total:
                raise ConflictError("Cannot reduce total seats below booked seats")
            event.total_seats = new_total
            event.seats_available = new_total - booked

        for field, value in changes.items():
            setattr(event, field, value)

        self.db.commit()
        self.db.refresh(event)
        return event

    def delete(self, event_id: int) -> None:
        """Delete an event only when it has no confirmed bookings."""
        event = self.events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")
        if self.events.has_confirmed_bookings(event.id):
            raise ConflictError("Cannot delete event with confirmed bookings")

        self.events.delete(event)
        self.db.commit()

    def add_seats(self, event_id: int, payload: EventAddSeats) -> Event:
        """Atomically increase the capacity and available seats of an upcoming event."""
        event = self.events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")

        now = utcnow()
        if event.starts_at <= now:
            raise ConflictError("Cannot add seats to an event that has already started")
        if not self.events.add_seats(event_id, payload.seats, now):
            self.db.refresh(event)
            if event.starts_at <= now:
                raise ConflictError("Cannot add seats to an event that has already started")
            raise ConflictError("Unable to add seats")

        self.db.commit()
        self.db.refresh(event)
        return event

    def list_upcoming(self, page: int, page_size: int) -> EventList:
        """Return one page of future events, soonest first."""
        now = utcnow()
        items = self.events.list_upcoming(now, offset=(page - 1) * page_size, limit=page_size)
        return EventList(
            items=items,
            total=self.events.count_upcoming(now),
            page=page,
            page_size=page_size,
        )

    def search(self, params: EventSearchParams, page: int, page_size: int) -> EventList:
        """Search with composable filters and the same pagination envelope as the list."""
        offset = (page - 1) * page_size
        return EventList(
            items=self.events.search(params, offset=offset, limit=page_size),
            total=self.events.count_search(params),
            page=page,
            page_size=page_size,
        )
