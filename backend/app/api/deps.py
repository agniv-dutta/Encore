"""Reusable HTTP dependencies: bearer authentication and role guards."""
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import AuthenticationError, ForbiddenError
from app.core.security import decode_token
from app.models import Role, User
from app.repositories.user_repository import UserRepository

# auto_error=False lets us return our own consistent JSON error shape.
_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the bearer token to a live user, or raise 401."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Not authenticated")

    try:
        payload = decode_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        raise AuthenticationError("Could not validate credentials") from None

    user = UserRepository(db).get(user_id)
    if user is None:
        raise AuthenticationError("Could not validate credentials")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    """Allow only admins through; a plain user gets 403, anonymous gets 401."""
    if user.role is not Role.ADMIN:
        raise ForbiddenError("Admin privileges required")
    return user
