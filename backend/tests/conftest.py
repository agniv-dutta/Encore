"""Shared fixtures: an isolated file-backed SQLite DB per test + a TestClient."""

import os
from secrets import token_urlsafe

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

os.environ.setdefault("JWT_SECRET", token_urlsafe(32))

from app.core.config import get_settings
from app.core.database import Base, get_db, make_engine
from app.main import create_app
from tests.helpers import auth_headers, login_user, register_user


@pytest.fixture()
def db_session(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path / 'test.db'}")
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session):
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def user_headers(client):
    """A registered plain user's bearer headers."""
    email = "regular.user@example.com"
    register_user(client, email)
    return auth_headers(login_user(client, email))


@pytest.fixture()
def admin_headers(client):
    """The configured admin account's bearer headers."""
    email = get_settings().admin_email
    register_user(client, email, full_name="Admin")
    return auth_headers(login_user(client, email))
