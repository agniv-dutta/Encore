"""Admin event management endpoints."""
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.database import get_db
from app.schemas.event import EventCreate, EventRead, EventUpdate
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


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
