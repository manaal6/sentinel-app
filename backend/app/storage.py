from __future__ import annotations

import re
import secrets
from datetime import UTC, datetime
from pathlib import Path

from .config import get_settings

_root = Path(get_settings().media_dir)


def media_root() -> Path:
    _root.mkdir(parents=True, exist_ok=True)
    return _root


def _safe_rel(rel: str) -> Path:
    root = media_root().resolve()
    target = (root / rel).resolve()
    if root not in target.parents and target != root:
        raise ValueError("path escapes media root")
    return target


def _write(data: bytes, subdir: str, stem: str, ext: str = ".jpg") -> str:
    folder = media_root() / subdir
    folder.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%S")
    filename = f"{stem}_{stamp}_{secrets.token_hex(4)}{ext}"
    (folder / filename).write_bytes(data)
    return f"{subdir}/{filename}"


def save_photo(data: bytes) -> str:
    return _write(data, "photos", "evt")


def save_face_image(name: str, data: bytes) -> str:
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", name).strip("_") or "face"
    return _write(data, "faces", safe[:40])


def resolve_media(rel_path: str) -> Path:
    return _safe_rel(rel_path)


def delete_media(rel_path: str | None) -> None:
    if not rel_path:
        return
    try:
        target = _safe_rel(rel_path)
    except ValueError:
        return
    try:
        target.unlink(missing_ok=True)
    except OSError:
        pass
