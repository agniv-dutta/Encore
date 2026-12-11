"""Business rules for reserving event tickets."""

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, NotFoundError
from app.core.time import utcnow
from app.models import Booking, User
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.schemas.booking import BookingCreate


class BookingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.bookings = BookingRepository(db)
        self.events = EventRepository(db)

    def book(self, event_id: int, user: User, payload: BookingCreate) -> Booking:
        event = self.events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")

        now = utcnow()
        if not self.bookings.reserve_seats(event_id, payload.tickets, now):
            inventory = self.bookings.get_inventory(event_id)
            if inventory is None:
                raise NotFoundError("Event not found")
            starts_at, seats_available = inventory
            if starts_at <= now:
                raise ConflictError("Event has already started")
            if seats_available < payload.tickets:
                raise ConflictError("Not enough seats available")
            raise ConflictError("Unable to reserve seats")

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=payload.tickets,
            total_price=event.ticket_price * payload.tickets,
        )
        self.bookings.add(booking)
        self.db.commit()
        self.db.refresh(booking)
        return booking
