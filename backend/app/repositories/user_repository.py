"""Data access for users."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import User


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        # Emails are stored lowercased, but compare defensively in SQL as well.
        return self.db.scalar(
            select(User).where(func.lower(User.email) == email.strip().lower())
        )

    def add(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        return user
