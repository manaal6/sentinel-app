from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from .config import get_settings


class _SlidingWindow:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window: float) -> bool:
        now = time.time()
        with self._lock:
            q = self._hits[key]
            while q and q[0] <= now - window:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True


_limiter = _SlidingWindow()


def rate_limit(scope: str, limit_attr: str, by_device: bool = False):
    """Dependency factory. limit_attr names a Settings field."""

    def dependency(request: Request) -> None:
        settings = get_settings()
        limit = int(getattr(settings, limit_attr))
        window = float(settings.rate_window_seconds)

        if by_device:
            ident = request.headers.get("x-device-id") or (
                request.client.host if request.client else "unknown"
            )
        else:
            ident = request.client.host if request.client else "unknown"

        if not _limiter.allow(f"{scope}:{ident}", limit, window):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests, slow down",
            )

    return dependency
