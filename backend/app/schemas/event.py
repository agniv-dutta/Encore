"""Event request/response schemas with validation rules."""

from datetime import UTC, datetime
from decimal import Decimal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    computed_field,
    field_validator,
    model_validator,
)

from app.core.time import utcnow
from app.models import Category


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def _future_utc(value: datetime) -> datetime:
    value = _as_utc(value)
    if value <= utcnow():
        raise ValueError("starts_at must be in the future")
    return value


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
        return _future_utc(value)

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
    def _must_be_in_the_future(cls, value: datetime | None) -> datetime | None:
        return _future_utc(value) if value is not None else None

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

    @computed_field
    @property
    def is_sold_out(self) -> bool:
        """Server-owned inventory state, independent of the client's clock."""
        return self.seats_available <= 0

    @computed_field
    @property
    def has_started(self) -> bool:
        """Server-owned time state so clock skew cannot re-open the doors."""
        return _as_utc(self.starts_at) <= utcnow()


class EventList(BaseModel):
    """One page of results plus the metadata a client needs to paginate."""

    items: list[EventRead]
    total: int
    page: int
    page_size: int


class EventSearchParams(BaseModel):
    """Combinable search filters; every field is optional."""

    q: str | None = None
    venue: str | None = None
    category: Category | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None
    min_price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    max_price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)

    @field_validator("date_from", "date_to")
    @classmethod
    def _normalise_datetime(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value) if value is not None else None

    @model_validator(mode="after")
    def _check_ranges(self) -> "EventSearchParams":
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price cannot be greater than max_price")
        if (
            self.date_from is not None
            and self.date_to is not None
            and self.date_from > self.date_to
        ):
            raise ValueError("date_from cannot be after date_to")
        return self
