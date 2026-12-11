"""Event catalogue model."""
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Enum, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.core.database import Base
from app.core.time import UTCDateTime, utcnow
from app.models.enums import Category

if TYPE_CHECKING:
    from app.models.booking import Booking


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("seats_available >= 0", name="ck_events_seats_non_negative"),
        CheckConstraint(
            "seats_available <= total_seats", name="ck_events_seats_within_capacity"
        ),
        CheckConstraint("total_seats >= 1", name="ck_events_total_seats_positive"),
        CheckConstraint("ticket_price >= 0", name="ck_events_price_non_negative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    venue: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[Category] = mapped_column(
        Enum(
            Category,
            native_enum=False,
            length=16,
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
    )
    starts_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, index=True)
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    total_seats: Mapped[int] = mapped_column(nullable=False)
    seats_available: Mapped[int] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, nullable=False)

    bookings: Mapped[list["Booking"]] = relationship(back_populates="event")

    @validates("code")
    def _normalise_code(self, _key: str, value: str) -> str:
        # Event codes are human-facing identifiers; compare them case-insensitively.
        return value.strip().upper()
