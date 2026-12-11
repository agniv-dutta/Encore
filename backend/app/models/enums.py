"""Domain enumerations shared by models, schemas and services."""
import enum


class Role(str, enum.Enum):
    USER = "user"
    ADMIN = "admin"


class Category(str, enum.Enum):
    CONCERT = "concert"
    CONFERENCE = "conference"
    SPORTS = "sports"
    THEATRE = "theatre"


class BookingStatus(str, enum.Enum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
