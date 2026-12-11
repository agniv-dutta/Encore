"""Event endpoints: public queries and admin-only management."""
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.core.database import get_db
from app.models import User
from app.schemas.booking import BookingCreate, BookingRead
from app.schemas.event import (
    EventCreate,
    EventList,
    EventRead,
    EventSearchParams,
    EventUpdate,
)
from app.schemas.event_seats import EventAddSeats
from app.services.booking_service import BookingService
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=EventList, dependencies=[Depends(get_current_user)])
def list_events(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
    db: Session = Depends(get_db),
) -> EventList:
    """List upcoming events only; past events are not bookable."""
    return EventService(db).list_upcoming(page, page_size)


# Registered before any "/{event_id}" route so "search" is never read as an id.
@router.get(
    "/search",
    response_model=list[EventRead],
    dependencies=[Depends(get_current_user)],
)
def search_events(
    params: Annotated[EventSearchParams, Query()],
    db: Session = Depends(get_db),
) -> list[EventRead]:
    """Search the catalogue with any combination of optional filters."""
    return EventService(db).search(params)


@router.post(
    "/{event_id}/book",
    response_model=BookingRead,
    status_code=status.HTTP_201_CREATED,
)
def book_event(
    event_id: int,
    payload: BookingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingRead:
    """Reserve tickets for the authenticated user."""
    return BookingService(db).book(event_id, user, payload)


@router.post(
    "/{event_id}/add-seats",
    response_model=EventRead,
    dependencies=[Depends(require_admin)],
)
def add_event_seats(
    event_id: int, payload: EventAddSeats, db: Session = Depends(get_db)
) -> EventRead:
    """Increase an upcoming event's total and available seats."""
    return EventService(db).add_seats(event_id, payload)


@router.post(
    "",
    response_model=EventRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def create_event(payload: EventCreate, db: Session = Depends(get_db)) -> EventRead:
    return EventService(db).create(payload)


@router.put(
    "/{event_id}",
    response_model=EventRead,
    dependencies=[Depends(require_admin)],
)
def update_event(
    event_id: int, payload: EventUpdate, db: Session = Depends(get_db)
) -> EventRead:
    return EventService(db).update(event_id, payload)


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)],
)
def delete_event(event_id: int, db: Session = Depends(get_db)) -> Response:
    EventService(db).delete(event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
