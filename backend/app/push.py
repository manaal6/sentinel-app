from __future__ import annotations

import asyncio
import logging
from typing import Any

from .config import get_settings

logger = logging.getLogger("sentinel.push")
_init_done = False
_available = False


def _init() -> bool:
    global _init_done, _available
    if _init_done:
        return _available
    _init_done = True

    settings = get_settings()
    if not settings.fcm_credentials:
        return False

    try:  # optional dependency: firebase-admin
        import firebase_admin
        from firebase_admin import credentials
    except Exception as exc:  # pragma: no cover
        logger.warning("firebase-admin not installed; push disabled (%s)", exc)
        return False

    try:
        if not firebase_admin._apps:  # type: ignore[attr-defined]
            firebase_admin.initialize_app(credentials.Certificate(settings.fcm_credentials))
        _available = True
    except Exception as exc:  # pragma: no cover
        logger.warning("FCM init failed: %s", exc)
        _available = False
    return _available


def enabled() -> bool:
    return _init()


def _send_sync(title: str, body: str, data: dict[str, Any]) -> bool:
    from firebase_admin import messaging

    settings = get_settings()
    message = messaging.Message(
        notification=messaging.Notification(title=title, body=body),
        data={k: str(v) for k, v in data.items()},
        topic=settings.fcm_topic,
    )
    try:
        messaging.send(message)
        return True
    except Exception as exc:  # pragma: no cover
        logger.warning("FCM send failed: %s", exc)
        return False


async def send_alert(title: str, body: str, data: dict[str, Any] | None = None) -> bool:
    if not _init():
        return False
    return await asyncio.to_thread(_send_sync, title, body, data or {})
