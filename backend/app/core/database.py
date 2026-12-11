"""SQLAlchemy engine, session factory and the FastAPI DB dependency."""
from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Declarative base all ORM models inherit from."""


def _connect_args(url: str) -> dict:
    # SQLite needs this flag to be used across FastAPI's threadpool.
    return {"check_same_thread": False} if url.startswith("sqlite") else {}


def make_engine(url: str):
    return create_engine(url, connect_args=_connect_args(url))


engine = make_engine(get_settings().database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """Yield a DB session per request and always close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
