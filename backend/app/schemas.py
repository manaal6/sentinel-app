from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

ROLES = {"owner", "viewer"}
RESULTS = {"KNOWN", "UNKNOWN", "NOFACE"}
COMMANDS = {"ARM", "DISARM", "SILENCE", "CLEAR", "SNAP"}


# ── Auth ────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str
    email: EmailStr


class RefreshRequest(BaseModel):
    refresh_token: str


class AccessToken(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ── Users ───────────────────────────────────────────────────
class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: str = "viewer"

    @field_validator("role")
    @classmethod
    def _role(cls, v: str) -> str:
        if v not in ROLES:
            raise ValueError("role must be owner or viewer")
        return v


class UserUpdate(BaseModel):
    password: str | None = Field(default=None, min_length=8, max_length=128)
    role: str | None = None
    is_active: bool | None = None

    @field_validator("role")
    @classmethod
    def _role(cls, v: str | None) -> str | None:
        if v is not None and v not in ROLES:
            raise ValueError("role must be owner or viewer")
        return v


# ── Events ──────────────────────────────────────────────────
class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    device_id: str
    result: str
    name: str | None
    confidence: float | None
    latency_ms: int | None
    expected_label: str | None
    photo_path: str | None
    created_at: datetime


class EventLabelUpdate(BaseModel):
    expected_label: str | None = None

    @field_validator("expected_label")
    @classmethod
    def _label(cls, v: str | None) -> str | None:
        if v is not None and v not in RESULTS:
            raise ValueError("expected_label must be KNOWN, UNKNOWN, NOFACE or null")
        return v


class EventStats(BaseModel):
    date: str
    known: int
    unknown: int
    noface: int
    total: int


class TestResultRow(BaseModel):
    id: int
    created_at: datetime
    result: str
    name: str | None
    expected_label: str | None
    correct: bool | None
    latency_ms: int | None


class TestResultsSummary(BaseModel):
    total: int
    labelled: int
    correct: int
    accuracy: float
    false_accepts: int
    false_rejects: int
    avg_latency_ms: float
    rows: list[TestResultRow]


# ── Faces ───────────────────────────────────────────────────
class FaceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    image_path: str | None
    created_by: str | None
    created_at: datetime


class FaceEnrollResponse(BaseModel):
    name: str
    id: int


# ── Device ──────────────────────────────────────────────────
class HeartbeatIn(BaseModel):
    device_id: str | None = None
    firmware: str | None = None
    rssi: int | None = None
    free_heap: int | None = None
    uptime_s: int | None = None
    armed: bool | None = None
    local_ip: str | None = None


class DeviceStatusOut(BaseModel):
    device_id: str
    online: bool
    armed: bool
    firmware: str | None
    rssi: int | None
    free_heap: int | None
    uptime_s: int | None
    last_seen: datetime | None
    enrolled_count: int
    local_ip: str | None = None


class HealthPoint(BaseModel):
    created_at: datetime
    rssi: int | None
    free_heap: int | None
    uptime_s: int | None


class CommandCreate(BaseModel):
    command: str

    @field_validator("command")
    @classmethod
    def _command(cls, v: str) -> str:
        v = v.strip().upper()
        if v not in COMMANDS:
            raise ValueError("unsupported command")
        return v


class CommandOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    device_id: str
    command: str
    status: str
    created_at: datetime
    acked_at: datetime | None


class CommandAck(BaseModel):
    ids: list[int] = Field(default_factory=list)


class RecognizeResponse(BaseModel):
    result: str
    name: str | None
    latency_ms: int


# ── Audit ───────────────────────────────────────────────────
class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor: str
    action: str
    detail: str | None
    created_at: datetime
