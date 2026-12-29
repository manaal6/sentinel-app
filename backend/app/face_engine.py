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


def _haar_locations(image_bytes: bytes) -> list[tuple[int, int, int, int]]:
    """Detect faces with OpenCV Haar (robust in dim/low-light frames).

    Returns (top, right, bottom, left) boxes. Empty when cv2 is unavailable
    or no face is found, so callers can fall back to dlib's HOG detector.
    """
    try:
        import cv2  # type: ignore
        import numpy as np  # type: ignore
    except Exception:
        return []

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None:
        return []
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    enhanced = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
    cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )
    if cascade.empty():
        return []

    boxes: list[tuple[int, int, int, int]] = []
    for img in (enhanced, gray):
        faces = cascade.detectMultiScale(
            img, scaleFactor=1.1, minNeighbors=4, minSize=(36, 36)
        )
        if len(faces):
            for (x, y, w, h) in faces:
                boxes.append((int(y), int(x + w), int(y + h), int(x)))
            break
    return boxes


def _shrink(image_bytes: bytes, max_side: int = 800) -> bytes:
    """Downscale large photos before detection/encoding to keep memory low."""
    try:
        from PIL import Image  # type: ignore
    except Exception:
        return image_bytes
    try:
        img = Image.open(io.BytesIO(image_bytes))
        if img.mode != "RGB":
            img = img.convert("RGB")
        w, h = img.size
        if max(w, h) <= max_side:
            return image_bytes
        scale = max_side / float(max(w, h))
        img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.BILINEAR)
        out = io.BytesIO()
        img.save(out, format="JPEG", quality=90)
        return out.getvalue()
    except Exception:
        return image_bytes


def _load_enrolled(db: Session) -> tuple[list[str], list[list[float]]]:
    names: list[str] = []
    encodings: list[list[float]] = []
    for face in db.query(Face).all():
        try:
            vec = json.loads(face.encoding)
        except (ValueError, TypeError):
            continue
        if not isinstance(vec, list) or not vec:
            continue
        if isinstance(vec[0], (list, tuple)):
            for item in vec:
                if isinstance(item, list) and len(item) == 128:
                    encodings.append([float(v) for v in item])
                    names.append(face.name)
        elif len(vec) == 128:
            encodings.append([float(v) for v in vec])
            names.append(face.name)
    return names, encodings


def recognize(db: Session, image_bytes: bytes) -> tuple[str, str | None, float | None]:
    """Return (result, name, confidence)."""
    if mode() == "stub":
        return _stub_result()

    import face_recognition  # type: ignore
    import numpy as np  # type: ignore

    data = _shrink(image_bytes)
    try:
        image = face_recognition.load_image_file(io.BytesIO(data))
        locations = _haar_locations(data) or face_recognition.face_locations(image)
        encodings = face_recognition.face_encodings(image, locations) if locations else []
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

    best_name = None
    distance = 9.0
    second_distance = 9.0
    for p in range(distances.shape[1]):
        per_person: dict[str, float] = {}
        for i, name in enumerate(names):
            d = float(distances[i, p])
            if name not in per_person or d < per_person[name]:
                per_person[name] = d
        ranked = sorted(per_person.items(), key=lambda kv: kv[1])
        top_name, top_distance = ranked[0]
        runner_up = ranked[1][1] if len(ranked) > 1 else 9.0
        if top_distance < distance:
            best_name, distance, second_distance = top_name, top_distance, runner_up

    confidence = round(max(0.0, min(1.0, 1.0 - distance)), 4)
    settings = get_settings()
    tolerance = settings.face_tolerance
    margin = settings.face_margin
    if best_name is not None and distance <= tolerance and (second_distance - distance) >= margin:
        return RESULT_KNOWN, best_name, confidence
    return RESULT_UNKNOWN, None, confidence


def compute_encoding(image_bytes: bytes) -> list[float]:
    """Return a 128-d encoding for enrollment. Raises FaceError."""
    if mode() == "stub":
        return [0.0] * 128

    import face_recognition  # type: ignore

    data = _shrink(image_bytes)
    try:
        image = face_recognition.load_image_file(io.BytesIO(data))
        locations = _haar_locations(data) or face_recognition.face_locations(image)
        if locations:
            locations = [
                max(
                    locations,
                    key=lambda box: max(0, box[2] - box[0]) * max(0, box[1] - box[3]),
                )
            ]
        encodings = face_recognition.face_encodings(image, locations) if locations else []
    except Exception as exc:
        raise FaceError(f"could not decode image: {exc}") from exc

    if not encodings:
        raise FaceError("no face detected in enrollment image")
    return [float(v) for v in encodings[0]]


def _largest_location(locations: list[tuple[int, int, int, int]]) -> list[tuple[int, int, int, int]]:
    return [
        max(locations, key=lambda box: max(0, box[2] - box[0]) * max(0, box[1] - box[3]))
    ]


def _degraded_variants(rgb) -> list[object]:
    """Camera-like degraded copies of an enrollment photo.

    ESP32-CAM night frames are small, dark and soft. Encoding degraded copies
    of the clean enrollment photo bridges that gap so dim probes match.
    """
    try:
        import cv2  # type: ignore
        import numpy as np  # type: ignore
        from PIL import Image  # type: ignore
    except Exception:
        return []

    variants = []
    h, w = rgb.shape[:2]
    for width, gamma, blur, quality in (
        (135, 2.4, 1.2, 35),
        (200, 1.9, 1.0, 50),
        (300, 1.6, 1.6, 60),
    ):
        try:
            nh = max(1, int(h * width / float(w)))
            small = cv2.resize(rgb, (width, nh), interpolation=cv2.INTER_AREA)
            f = np.power(small.astype("float32") / 255.0, gamma)
            small = (f * 255.0).astype("uint8")
            small = cv2.GaussianBlur(small, (0, 0), blur)
            ok, buf = cv2.imencode(
                ".jpg",
                cv2.cvtColor(small, cv2.COLOR_RGB2BGR),
                [int(cv2.IMWRITE_JPEG_QUALITY), quality],
            )
            if ok:
                variants.append(np.array(Image.open(io.BytesIO(buf.tobytes())).convert("RGB")))
        except Exception:
            continue
    return variants


def compute_encodings(image_bytes: bytes) -> list[list[float]]:
    """Return encodings for enrollment: clean photo + degraded camera-like variants."""
    if mode() == "stub":
        return [[0.0] * 128]

    import face_recognition  # type: ignore

    data = _shrink(image_bytes)
    try:
        image = face_recognition.load_image_file(io.BytesIO(data))
    except Exception as exc:
        raise FaceError(f"could not decode image: {exc}") from exc

    try:
        locations = _haar_locations(data) or face_recognition.face_locations(image)
    except Exception as exc:
        raise FaceError(f"could not decode image: {exc}") from exc
    if not locations:
        raise FaceError("no face detected in enrollment image")

    results: list[list[float]] = []
    try:
        encs = face_recognition.face_encodings(image, _largest_location(locations))
        if encs:
            results.append([float(v) for v in encs[0]])
    except Exception as exc:
        raise FaceError(f"could not decode image: {exc}") from exc

    for variant in _degraded_variants(image):
        try:
            variant_bytes = io.BytesIO()
            from PIL import Image  # type: ignore

            Image.fromarray(variant).save(variant_bytes, format="JPEG", quality=90)
            raw = variant_bytes.getvalue()
            v_locations = _haar_locations(raw) or face_recognition.face_locations(variant)
            if not v_locations:
                continue
            encs = face_recognition.face_encodings(variant, _largest_location(v_locations))
            if encs:
                results.append([float(v) for v in encs[0]])
        except Exception:
            continue

    if not results:
        raise FaceError("no face detected in enrollment image")
    return results
