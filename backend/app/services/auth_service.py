"""Registration and credential verification rules."""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AuthenticationError, ConflictError
from app.core.security import create_access_token, hash_password, verify_password
from app.models import Role, User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import RegisterRequest, Token


class AuthService:
    def __init__(self, db: Session, settings: Settings | None = None) -> None:
        self.db = db
        self.settings = settings or get_settings()
        self.users = UserRepository(db)

    def register(self, payload: RegisterRequest) -> User:
        """Create a user with a normalized email and a hashed password."""
        email = payload.email.strip().lower()
        if self.users.get_by_email(email):
            raise ConflictError("Email already registered")

        user = User(
            email=email,
            full_name=payload.full_name.strip(),
            password_hash=hash_password(payload.password),
            role=self._role_for(email),
        )
        try:
            self.users.add(user)
            self.db.commit()
        except IntegrityError:
            # Catches the race where another request registered the same email.
            self.db.rollback()
            raise ConflictError("Email already registered") from None
        self.db.refresh(user)
        return user

    def authenticate(self, email: str, password: str) -> User:
        """Verify credentials without revealing whether the email exists."""
        user = self.users.get_by_email(email)
        # Same generic error for both branches to avoid user enumeration.
        if user is None or not verify_password(password, user.password_hash):
            raise AuthenticationError("Invalid email or password")
        return user

    def login(self, email: str, password: str) -> Token:
        """Verify credentials and issue the API token as one business action."""
        user = self.authenticate(email, password)
        return Token(access_token=create_access_token(user.id, user.role.value))

    def _role_for(self, email: str) -> Role:
        admin_email = self.settings.admin_email.strip().lower()
        return Role.ADMIN if email == admin_email else Role.USER
