"""Face recognition engine.

Recognition runs on the backend (the ESP32-CAM only captures). Two modes:

- real : face_recognition/dlib + numpy (install requirements-face.txt)
- stub : deterministic result from settings, for tests/demo without dlib

Set FACE_ENGINE=auto (default) | real | stub.
"""

from __future__ import annotations

import io
import json
import logging

from sqlalchemy.orm import Session

from .config import get_settings
from .models import Face

logger = logging.getLogger("sentinel.face")

RESULT_KNOWN = "KNOWN"
RESULT_UNKNOWN = "UNKNOWN"
RESULT_NOFACE = "NOFACE"
VALID_RESULTS = {RESULT_KNOWN, RESULT_UNKNOWN, RESULT_NOFACE}

# Loaded lazily so the app can boot with FACE_ENGINE=stub.
_engine_state: dict[str, object] = {}


class FaceError(Exception):
    """Raised when an image cannot be processed."""


def _try_load_real() -> bool:
    if "real" in _engine_state:
        return bool(_engine_state["real"])
    ok = True
    try:
        import face_recognition  # noqa: F401
        import numpy  # noqa: F401
    except Exception as exc:  # pragma: no cover - depends on local install
        logger.warning("face engine unavailable: %s", exc)
        ok = False
    _engine_state["real"] = ok
    return ok


def mode() -> str:
    requested = get_settings().face_engine.lower().strip()
    if requested == "stub":
        return "stub"
    if requested == "real":
        return "real" if _try_load_real() else "stub"
    return "real" if _try_load_real() else "stub"


def _stub_result() -> tuple[str, str | None, float | None]:
    raw = get_settings().face_stub_result.strip()
    upper = raw.upper()
    if upper in VALID_RESULTS:
        name = "Test User" if upper == RESULT_KNOWN else None
        return upper, name, 0.0 if upper == RESULT_KNOWN else None
    # Any other value is treated as an enrolled name for demo purposes.
    return RESULT_KNOWN, raw, 0.0


def _load_enrolled(db: Session) -> tuple[list[str], list[list[float]]]:
    names: list[str] = []
    encodings: list[list[float]] = []
    for face in db.query(Face).all():
        try:
            vec = json.loads(face.encoding)
        except (ValueError, TypeError):
            continue
        if isinstance(vec, list) and vec:
            encodings.append(vec)
            names.append(face.name)
    return names, encodings


def recognize(db: Session, image_bytes: bytes) -> tuple[str, str | None, float | None]:
    """Return (result, name, confidence)."""
    if mode() == "stub":
        return _stub_result()

    import face_recognition  # type: ignore
    import numpy as np  # type: ignore

    try:
        image = face_recognition.load_image_file(io.BytesIO(image_bytes))
        locations = face_recognition.face_locations(image)
        encodings = face_recognition.face_encodings(image, locations)
    except Exception as exc:
        raise FaceError(f"could not decode image: {exc}") from exc

    if not locations or not encodings:
        return RESULT_NOFACE, None, None

    names, enrolled = _load_enrolled(db)
    if not enrolled:
        return RESULT_UNKNOWN, None, None

    known = np.array(enrolled, dtype=np.float64)
    probe = np.array(encodings, dtype=np.float64)
    distances = np.linalg.norm(known[:, None, :] - probe[None, :, :], axis=2)
    best = distances.min(axis=0)
    idx = int(best.argmin())
    confidence = round(max(0.0, min(1.0, 1.0 - float(best[idx]))), 4)

    tolerance = get_settings().face_tolerance
    if float(best[idx]) <= tolerance:
        return RESULT_KNOWN, names[idx], confidence
    return RESULT_UNKNOWN, None, confidence


def compute_encoding(image_bytes: bytes) -> list[float]:
    """Return a 128-d encoding for enrollment. Raises FaceError."""
    if mode() == "stub":
        return [0.0] * 128

    import face_recognition  # type: ignore

    try:
        image = face_recognition.load_image_file(io.BytesIO(image_bytes))
        encodings = face_recognition.face_encodings(image)
    except Exception as exc:
        raise FaceError(f"could not decode image: {exc}") from exc

    if not encodings:
        raise FaceError("no face detected in enrollment image")
    return [float(v) for v in encodings[0]]
