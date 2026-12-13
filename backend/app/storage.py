from __future__ import annotations

import mimetypes
import re
import secrets
from datetime import UTC, datetime
from pathlib import Path

from .config import get_settings

_root = Path(get_settings().media_dir)


def _use_db() -> bool:
    return get_settings().media_storage.lower() == "db"


def _guess_type(rel_path: str) -> str:
    return mimetypes.guess_type(rel_path)[0] or "application/octet-stream"


def media_root() -> Path:
    _root.mkdir(parents=True, exist_ok=True)
    return _root


def _safe_rel(rel: str) -> Path:
    root = media_root().resolve()
    target = (root / rel).resolve()
    if root not in target.parents and target != root:
        raise ValueError("path escapes media root")
    return target


def _new_rel(subdir: str, stem: str, ext: str = ".jpg") -> str:
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%S")
    filename = f"{stem}_{stamp}_{secrets.token_hex(4)}{ext}"
    return f"{subdir}/{filename}"


def _write(data: bytes, subdir: str, stem: str, ext: str = ".jpg") -> str:
    rel = _new_rel(subdir, stem, ext)
    if _use_db():
        from .database import SessionLocal
        from .models import MediaBlob

        db = SessionLocal()
        try:
            db.add(
                MediaBlob(
                    path=rel,
                    content_type=_guess_type(rel),
                    size=len(data),
                    data=data,
                )
            )
            db.commit()
        finally:
            db.close()
        return rel
    folder = media_root() / subdir
    folder.mkdir(parents=True, exist_ok=True)
    (media_root() / rel).write_bytes(data)
    return rel


def save_photo(data: bytes) -> str:
    return _write(data, "photos", "evt")


def save_face_image(name: str, data: bytes) -> str:
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", name).strip("_") or "face"
    return _write(data, "faces", safe[:40])


def resolve_media(rel_path: str) -> Path:
    return _safe_rel(rel_path)


def read_media(rel_path: str) -> tuple[bytes | None, str]:
    if _use_db():
        from .database import SessionLocal
        from .models import MediaBlob

        db = SessionLocal()
        try:
            blob = db.query(MediaBlob).filter(MediaBlob.path == rel_path).first()
            if blob is None:
                return None, _guess_type(rel_path)
            return bytes(blob.data), blob.content_type or _guess_type(rel_path)
        finally:
            db.close()
    try:
        target = _safe_rel(rel_path)
    except ValueError:
        return None, _guess_type(rel_path)
    if not target.is_file():
        return None, _guess_type(rel_path)
    try:
        return target.read_bytes(), _guess_type(rel_path)
    except OSError:
        return None, _guess_type(rel_path)


def media_response(rel_path: str):
    from fastapi import HTTPException, status
    from fastapi.responses import Response

    data, content_type = read_media(rel_path)
    if data is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    return Response(content=data, media_type=content_type)


def delete_media(rel_path: str | None) -> None:
    if not rel_path:
        return
    if _use_db():
        from .database import SessionLocal
        from .models import MediaBlob

        db = SessionLocal()
        try:
            db.query(MediaBlob).filter(MediaBlob.path == rel_path).delete()
            db.commit()
        finally:
            db.close()
    try:
        target = _safe_rel(rel_path)
    except ValueError:
        return
    try:
        target.unlink(missing_ok=True)
    except OSError:
        pass
