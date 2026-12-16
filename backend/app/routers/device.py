from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from ..audit import log_audit
from ..config import get_settings
from ..database import get_db
from ..deps import get_current_user, require_owner
from ..live_registry import get_local_ip
from ..models import Command, Device, DeviceHeartbeat, Face, User
from ..schemas import CommandCreate, CommandOut, DeviceStatusOut, HealthPoint

router = APIRouter(prefix="/api/v1/device", tags=["device"])

ONLINE_WINDOW = timedelta(seconds=90)


def get_or_create_device(db: Session, device_id: str) -> Device:
    device = db.query(Device).filter(Device.device_id == device_id).first()
    if device is None:
        device = Device(device_id=device_id)
        db.add(device)
        db.commit()
        db.refresh(device)
    return device


def _status(db: Session, device: Device) -> DeviceStatusOut:
    now = datetime.now(UTC).replace(tzinfo=None)
    online = bool(device.last_seen and now - device.last_seen <= ONLINE_WINDOW)
    count = db.query(Face).count()
    return DeviceStatusOut(
        device_id=device.device_id,
        online=online,
        armed=device.armed,
        firmware=device.firmware,
        rssi=device.rssi,
        free_heap=device.free_heap,
        uptime_s=device.uptime_s,
        last_seen=device.last_seen,
        enrolled_count=count,
        local_ip=get_local_ip(device.device_id),
    )


@router.get("/status", response_model=DeviceStatusOut)
def device_status(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> DeviceStatusOut:
    device = get_or_create_device(db, get_settings().default_device_id)
    return _status(db, device)


@router.get("/health", response_model=list[HealthPoint])
def device_health(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    hours: int = Query(24, ge=1, le=168),
) -> list[HealthPoint]:
    since = datetime.now(UTC).replace(tzinfo=None) - timedelta(hours=hours)
    rows = (
        db.query(DeviceHeartbeat)
        .filter(DeviceHeartbeat.created_at >= since)
        .order_by(DeviceHeartbeat.created_at.asc())
        .limit(2000)
        .all()
    )
    return [
        HealthPoint(
            created_at=r.created_at,
            rssi=r.rssi,
            free_heap=r.free_heap,
            uptime_s=r.uptime_s,
        )
        for r in rows
    ]


@router.post("/commands", response_model=CommandOut, status_code=status.HTTP_201_CREATED)
def create_command(
    payload: CommandCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> Command:
    device_id = get_settings().default_device_id
    command = Command(device_id=device_id, command=payload.command, created_by=actor.email)
    db.add(command)
    db.commit()
    db.refresh(command)
    log_audit(db, actor.email, "command.create", f"{payload.command} id={command.id}")
    return command


@router.get("/command-log", response_model=list[CommandOut])
def command_log(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    limit: int = Query(50, ge=1, le=200),
) -> list[Command]:
    query = db.query(Command).order_by(Command.created_at.desc(), Command.id.desc())
    return query.limit(limit).all()
