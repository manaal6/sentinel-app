from __future__ import annotations

import csv
import io
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session

from ..audit import log_audit
from ..database import get_db
from ..deps import get_current_user, require_owner
from ..models import Event, User
from ..schemas import EventLabelUpdate, EventOut, EventStats
from ..storage import delete_media, resolve_media

router = APIRouter(prefix="/api/v1/events", tags=["events"])


def _query(
    db: Session,
    result: str | None,
    name: str | None,
    device_id: str | None,
    since: datetime | None,
    until: datetime | None,
):
    q = db.query(Event)
    if result:
        q = q.filter(Event.result == result.upper())
    if name:
        q = q.filter(Event.name.ilike(f"%{name}%"))
    if device_id:
        q = q.filter(Event.device_id == device_id)
    if since:
        q = q.filter(Event.created_at >= since)
    if until:
        q = q.filter(Event.created_at <= until)
    return q


@router.get("", response_model=list[EventOut])
def list_events(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    result: str | None = None,
    name: str | None = None,
    device_id: str | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
) -> list[Event]:
    q = _query(db, result, name, device_id, since, until)
    return q.order_by(Event.created_at.desc(), Event.id.desc()).offset(offset).limit(limit).all()


@router.get("/stats", response_model=list[EventStats])
def event_stats(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    days: int = Query(7, ge=1, le=90),
) -> list[EventStats]:
    days = min(days, 90)
    now = datetime.now(UTC).replace(tzinfo=None)
    start = (now - timedelta(days=days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)

    buckets: dict[str, dict[str, int]] = {}
    for i in range(days):
        key = (start + timedelta(days=i)).date().isoformat()
        buckets[key] = {"known": 0, "unknown": 0, "noface": 0}

    for (created_at, result) in (
        db.query(Event.created_at, Event.result).filter(Event.created_at >= start).all()
    ):
        key = created_at.date().isoformat()
        bucket = buckets.get(key)
        if bucket is None:
            continue
        bucket[result.lower()] = bucket.get(result.lower(), 0) + 1

    out: list[EventStats] = []
    for key in sorted(buckets):
        b = buckets[key]
        total = b["known"] + b["unknown"] + b["noface"]
        out.append(
            EventStats(
                date=key,
                known=b["known"],
                unknown=b["unknown"],
                noface=b["noface"],
                total=total,
            )
        )
    return out


@router.get("/export.csv")
def export_events_csv(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    result: str | None = None,
    name: str | None = None,
    device_id: str | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
) -> StreamingResponse:
    q = _query(db, result, name, device_id, since, until)
    rows = q.order_by(Event.created_at.asc()).limit(50000).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "id",
            "created_at",
            "device_id",
            "result",
            "name",
            "confidence",
            "latency_ms",
            "expected_label",
        ]
    )
    for e in rows:
        writer.writerow(
            [
                e.id,
                e.created_at.isoformat(),
                e.device_id,
                e.result,
                e.name or "",
                "" if e.confidence is None else f"{e.confidence:.4f}",
                "" if e.latency_ms is None else e.latency_ms,
                e.expected_label or "",
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="sentinel-events.csv"'},
    )


@router.get("/{event_id}", response_model=EventOut)
def get_event(
    event_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Event:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    return event


@router.get("/{event_id}/photo")
def get_event_photo(
    event_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> FileResponse:
    event = db.get(Event, event_id)
    if event is None or not event.photo_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    try:
        path = resolve_media(event.photo_path)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found"
        ) from None
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    return FileResponse(path, media_type="image/jpeg", filename=path.name)


@router.patch("/{event_id}", response_model=EventOut)
def label_event(
    event_id: int,
    payload: EventLabelUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> Event:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    event.expected_label = payload.expected_label
    db.commit()
    db.refresh(event)
    log_audit(db, actor.email, "event.label", f"event={event.id} expected={event.expected_label}")
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> None:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    delete_media(event.photo_path)
    db.delete(event)
    db.commit()
    log_audit(db, actor.email, "event.delete", f"event={event_id}")
