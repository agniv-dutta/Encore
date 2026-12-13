"""Request and response models for ticket bookings."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models import BookingStatus, Category


class BookingCreate(BaseModel):
    tickets: int = Field(ge=1, strict=True)


class BookingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    booked_at: datetime
    status: BookingStatus


class EventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    venue: str
    category: Category
    starts_at: datetime


class BookingMeRead(BookingRead):
    event: EventSummary
    can_cancel: bool
