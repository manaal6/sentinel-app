from __future__ import annotations

import hmac

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import get_settings
from .database import get_db
from .models import User
from .security import decode_token

bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(detail: str = "Not authenticated") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if creds is None:
        raise _unauthorized()
    try:
        payload = decode_token(creds.credentials)
    except jwt.PyJWTError:
        raise _unauthorized("Invalid or expired token") from None

    if payload.get("type") != "access":
        raise _unauthorized("Wrong token type")

    user_id = payload.get("sub")
    if not user_id:
        raise _unauthorized()

    user = db.get(User, int(user_id))
    if user is None or not user.is_active:
        raise _unauthorized("User disabled or missing")
    return user


def require_owner(user: User = Depends(get_current_user)) -> User:
    if user.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owner role required")
    return user


def verify_device_key(
    x_device_key: str | None = Header(default=None),
    x_device_id: str | None = Header(default=None),
) -> str:
    settings = get_settings()
    if not x_device_key or not hmac.compare_digest(x_device_key, settings.device_api_key):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid device key")
    return (x_device_id or settings.default_device_id).strip()
