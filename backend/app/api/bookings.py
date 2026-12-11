"""Authenticated booking history and cancellation endpoints."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models import User
from app.schemas.booking import BookingMeRead, BookingRead
from app.services.booking_service import BookingService

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.get("/me", response_model=list[BookingMeRead])
def my_bookings(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BookingMeRead]:
    """List the authenticated user's bookings, newest first."""
    return BookingService(db).list_for_user(user)


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingRead,
    status_code=status.HTTP_200_OK,
)
def cancel_booking(
    booking_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingRead:
    """Cancel an owned booking before its event starts."""
    return BookingService(db).cancel(booking_id, user)
