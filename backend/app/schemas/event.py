"""Event request/response schemas with validation rules."""
from datetime import datetime, timezone
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.time import utcnow
from app.models import Category


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(
        timezone.utc
    )


class EventBase(BaseModel):
    code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    venue: str = Field(min_length=1, max_length=255)
    category: Category
    starts_at: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    total_seats: int = Field(ge=1)


class EventCreate(EventBase):
    @field_validator("starts_at")
    @classmethod
    def _must_be_in_the_future(cls, value: datetime) -> datetime:
        value = _as_utc(value)
        if value <= utcnow():
            raise ValueError("starts_at must be in the future")
        return value

    @field_validator("code")
    @classmethod
    def _normalise_code(cls, value: str) -> str:
        return value.strip().upper()


class EventUpdate(BaseModel):
    """Partial update; only fields explicitly supplied are changed."""

    code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=255)
    venue: str | None = Field(default=None, min_length=1, max_length=255)
    category: Category | None = None
    starts_at: datetime | None = None
    ticket_price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    total_seats: int | None = Field(default=None, ge=1)

    @field_validator("starts_at")
    @classmethod
    def _normalise_datetime(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value) if value is not None else None

    @field_validator("code")
    @classmethod
    def _normalise_code(cls, value: str | None) -> str | None:
        return value.strip().upper() if value is not None else None


class EventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: Category
    starts_at: datetime
    ticket_price: Decimal
    total_seats: int
    seats_available: int
    created_at: datetime
