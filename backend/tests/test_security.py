"""Unit tests for password hashing and JWT helpers (no HTTP involved)."""

from datetime import timedelta

import jwt
import pytest
from freezegun import freeze_time
from pydantic import ValidationError

from app.core.config import Settings
from app.core.security import (
    create_access_token,
    decode_token,
    hash_password,
    verify_password,
)


def test_jwt_secret_must_be_configured_and_at_least_32_characters(monkeypatch):
    monkeypatch.delenv("JWT_SECRET")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)
    with pytest.raises(ValidationError):
        Settings(_env_file=None, jwt_secret="short")

    assert len(Settings(_env_file=None, jwt_secret="s" * 32).jwt_secret) == 32


def test_hash_password_is_salted_and_verifiable():
    first = hash_password("correct horse battery")
    second = hash_password("correct horse battery")

    assert first != second
    assert "correct horse battery" not in first
    assert verify_password("correct horse battery", first)
    assert not verify_password("wrong password", first)


@freeze_time("2026-01-10 12:00:00")
def test_access_token_contains_sub_role_and_expiry():
    token = create_access_token(user_id=42, role="admin")
    payload = decode_token(token)

    assert payload["sub"] == "42"
    assert payload["role"] == "admin"
    assert payload["exp"] > payload["iat"]


def test_expired_token_is_rejected():
    with freeze_time("2026-01-10 12:00:00"):
        token = create_access_token(user_id=7, role="user", expires_delta=timedelta(minutes=5))

    with freeze_time("2026-01-10 12:06:00"):
        with pytest.raises(jwt.ExpiredSignatureError):
            decode_token(token)


def test_tampered_token_is_rejected():
    token = create_access_token(user_id=7, role="user")
    header, payload, signature = token.split(".")
    tampered = f"{header}.{payload}.{signature[:-2]}xx"

    with pytest.raises(jwt.InvalidTokenError):
        decode_token(tampered)
