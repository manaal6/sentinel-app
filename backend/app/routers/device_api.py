from __future__ import annotations

import time
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from ..audit import log_audit
from ..database import get_db
from ..deps import verify_device_key
from ..face_engine import FaceError
from ..face_engine import recognize as run_recognize
from ..limits import rate_limit
from ..live_registry import get_local_ip, set_local_ip
from ..models import Command, DeviceHeartbeat, Event
from ..push import send_alert
from ..schemas import CommandAck, HeartbeatIn, RecognizeResponse
from ..storage import save_photo
from ..ws import manager
from .device import get_or_create_device

router = APIRouter(prefix="/api/v1", tags=["device-api"])

MAX_UPLOAD = 8 * 1024 * 1024


@router.post(
    "/recognize",
    response_model=RecognizeResponse,
    dependencies=[Depends(rate_limit("device", "device_rate_limit", by_device=True))],
)
async def recognize(
    request: Request,
    device_id: str = Depends(verify_device_key),
    db: Session = Depends(get_db),
) -> RecognizeResponse:
    data = await request.body()
    if not data:
        raise HTTPException(status_code=400, detail="empty image")
    if len(data) > MAX_UPLOAD:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="image too large",
        )

    started = time.perf_counter()
    try:
        result, name, confidence = await run_in_threadpool(run_recognize, db, data)
    except FaceError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    latency_ms = int((time.perf_counter() - started) * 1000)

    photo_path = save_photo(data)
    event = Event(
        device_id=device_id,
        result=result,
        name=name,
        confidence=confidence,
        latency_ms=latency_ms,
        photo_path=photo_path,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    device = get_or_create_device(db, device_id)
    device.last_seen = datetime.now(UTC).replace(tzinfo=None)
    db.commit()

    await manager.broadcast(
        {
            "type": "event",
            "event": {
                "id": event.id,
                "device_id": event.device_id,
                "result": event.result,
                "name": event.name,
                "confidence": event.confidence,
                "latency_ms": event.latency_ms,
                "created_at": event.created_at.isoformat(),
                "photo_url": f"/api/v1/events/{event.id}/photo",
            },
        }
    )

    if result == "UNKNOWN":
        await send_alert(
            "Sentinel: unknown face",
            f"Unknown face detected on {device_id}",
            {"event_id": event.id, "result": result},
        )

    return RecognizeResponse(result=result, name=name, latency_ms=latency_ms)


@router.get("/device/commands")
def poll_commands(
    device_id: str = Depends(verify_device_key),
    db: Session = Depends(get_db),
) -> Response:
    pending = (
        db.query(Command)
        .filter(Command.device_id == device_id, Command.status == "pending")
        .order_by(Command.created_at.asc())
        .limit(20)
        .all()
    )
    if not pending:
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    now = datetime.now(UTC).replace(tzinfo=None)
    for cmd in pending:
        cmd.status = "dispatched"
        cmd.dispatched_at = now
    db.commit()

    return JSONResponse(
        {"commands": [{"id": c.id, "command": c.command} for c in pending]}
    )


@router.post("/device/commands/ack")
def ack_commands(
    payload: CommandAck,
    device_id: str = Depends(verify_device_key),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.ids:
        return {"acked": 0}

    now = datetime.now(UTC).replace(tzinfo=None)
    commands = (
        db.query(Command)
        .filter(Command.device_id == device_id, Command.id.in_(payload.ids))
        .all()
    )
    for cmd in commands:
        if cmd.status != "acked":
            cmd.status = "acked"
            cmd.acked_at = now
    db.commit()
    log_audit(db, device_id, "command.ack", f"ids={payload.ids}")
    return {"acked": len(commands)}


@router.post("/device/heartbeat")
async def heartbeat(
    payload: HeartbeatIn,
    device_id: str = Depends(verify_device_key),
    db: Session = Depends(get_db),
) -> dict:
    device = get_or_create_device(db, payload.device_id or device_id)
    device.last_seen = datetime.now(UTC).replace(tzinfo=None)
    if payload.firmware is not None:
        device.firmware = payload.firmware
    if payload.rssi is not None:
        device.rssi = payload.rssi
    if payload.free_heap is not None:
        device.free_heap = payload.free_heap
    if payload.uptime_s is not None:
        device.uptime_s = payload.uptime_s
    if payload.armed is not None:
        device.armed = payload.armed
    if payload.local_ip:
        ip = payload.local_ip.strip()
        parts = ip.split(".")
        if len(parts) == 4 and all(p.isdigit() and 0 <= int(p) <= 255 for p in parts):
            set_local_ip(device.device_id, ip)

    db.add(
        DeviceHeartbeat(
            device_id=device.device_id,
            rssi=payload.rssi,
            free_heap=payload.free_heap,
            uptime_s=payload.uptime_s,
        )
    )
    db.commit()

    await manager.broadcast(
        {
            "type": "heartbeat",
            "device_id": device.device_id,
            "online": True,
            "armed": device.armed,
            "rssi": device.rssi,
            "free_heap": device.free_heap,
            "uptime_s": device.uptime_s,
            "local_ip": get_local_ip(device.device_id),
        }
    )
    return {"ok": True}
