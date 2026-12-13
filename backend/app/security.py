from __future__ import annotations

from datetime import UTC, datetime, timedelta

import jwt
from passlib.context import CryptContext

from .config import get_settings

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return pwd_context.verify(password, hashed)
    except ValueError:
        return False


def _encode(sub: int, token_type: str, expires: timedelta, extra: dict | None = None) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict = {
        "sub": str(sub),
        "type": token_type,
        "iat": now,
        "exp": now + expires,
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def create_access_token(user_id: int, role: str, email: str) -> str:
    settings = get_settings()
    return _encode(
        user_id,
        "access",
        timedelta(minutes=settings.access_token_minutes),
        {"role": role, "email": email},
    )


def create_refresh_token(user_id: int) -> str:
    settings = get_settings()
    return _encode(user_id, "refresh", timedelta(days=settings.refresh_token_days))


def decode_token(token: str) -> dict:
    settings = get_settings()
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
