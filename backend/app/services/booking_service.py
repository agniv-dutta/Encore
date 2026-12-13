"""Business rules for reserving event tickets."""

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, ForbiddenError, NotFoundError
from app.core.time import utcnow
from app.models import Booking, BookingStatus, User
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.schemas.booking import BookingCreate, BookingMeRead, EventSummary


class BookingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.bookings = BookingRepository(db)
        self.events = EventRepository(db)

    def book(self, event_id: int, user: User, payload: BookingCreate) -> Booking:
        """Atomically reserve seats and persist the booking price snapshot."""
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

    def list_for_user(self, user: User) -> list[BookingMeRead]:
        """Return the user's bookings with event details and cancellation eligibility."""
        now = utcnow()
        return [
            BookingMeRead(
                id=booking.id,
                user_id=booking.user_id,
                event_id=booking.event_id,
                tickets=booking.tickets,
                total_price=booking.total_price,
                booked_at=booking.booked_at,
                status=booking.status,
                event=EventSummary(
                    name=booking.event.name,
                    venue=booking.event.venue,
                    category=booking.event.category,
                    starts_at=booking.event.starts_at,
                ),
                can_cancel=(
                    booking.status is BookingStatus.CONFIRMED and booking.event.starts_at > now
                ),
            )
            for booking in self.bookings.list_for_user(user.id)
        ]

    def cancel(self, booking_id: int, user: User) -> Booking:
        """Cancel an owned upcoming booking and restore its seats atomically."""
        booking = self.bookings.get_for_cancellation(booking_id)
        if booking is None:
            raise NotFoundError("Booking not found")
        if booking.user_id != user.id:
            raise ForbiddenError("You can only cancel your own bookings")
        if booking.event.starts_at <= utcnow():
            raise ConflictError("Cannot cancel a booking after the event has started")
        if not self.bookings.mark_cancelled(booking.id, user.id):
            raise ConflictError("Booking is already cancelled")
        if not self.events.restore_seats(booking.event_id, booking.tickets):
            self.db.rollback()
            raise NotFoundError("Event not found")

        self.db.commit()
        self.db.refresh(booking)
        return booking
