"""Request model for adding event seat inventory."""

from pydantic import BaseModel, Field


class EventAddSeats(BaseModel):
    seats: int = Field(ge=1, strict=True)
