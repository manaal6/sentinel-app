# Sentinel Backend

FastAPI service that verifies faces, stores events, pushes alerts, and relays
commands to the ESP32-CAM. Face recognition runs here (the ESP32-CAM only
captures stills — see `../docs/decision-face-recognition.md`).

## Stack

- FastAPI + Uvicorn
- SQLAlchemy 2 + Alembic (SQLite for dev, PostgreSQL for production)
- PyJWT access/refresh tokens, passlib `pbkdf2_sha256`
- `face_recognition` (dlib) + numpy + OpenCV for the real engine
- WebSocket fan-out for live events, optional Firebase Cloud Messaging push

## Run (development, no dlib)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Open http://127.0.0.1:8000/docs. On first start it creates `sentinel.db`, the
`media/` folder, and the owner from `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD`.

Run tests (stub face engine, isolated temp DB):

```powershell
pytest
```

## Run with the real face engine

```powershell
pip install -r requirements-face.txt
# in .env: FACE_ENGINE=real
```

`FACE_ENGINE=auto` (default) uses the real engine when dlib is importable and
falls back to the stub otherwise. `FACE_TOLERANCE` defaults to `0.5`.

## Docker + PostgreSQL

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Compose sets `DATABASE_URL=postgresql+psycopg://sentinel:sentinel@db:5432/sentinel`.
For schema migrations in production set `AUTO_CREATE_DB=false` and run:

```powershell
alembic upgrade head
```

## Configuration

All settings are environment variables (see `.env.example`):

| Key | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./sentinel.db` | Use `postgresql+psycopg://...` in prod |
| `JWT_SECRET` | `change-me` | Set a long random value |
| `ACCESS_TOKEN_MINUTES` / `REFRESH_TOKEN_DAYS` | `720` / `14` | |
| `DEVICE_API_KEY` | `dev-device-key` | Shared secret in ESP32 `config.h` |
| `DEFAULT_DEVICE_ID` | `sentinel-01` | Used when no `X-Device-Id` header |
| `FACE_ENGINE` | `auto` | `auto` / `real` / `stub` |
| `FACE_TOLERANCE` | `0.5` | Lower = stricter matching |
| `FACE_STUB_RESULT` | `NOFACE` | Stub output, or a name for a KNOWN demo |
| `MEDIA_DIR` | `media` | Event photos and face images |

## API

Browser/app (JWT bearer):

- `POST /api/v1/auth/login` → access + refresh tokens
- `POST /api/v1/auth/refresh`, `GET /api/v1/auth/me`
- `GET /api/v1/users` (owner), `POST /api/v1/users` (owner), `PATCH /api/v1/users/{id}` (owner)
- `GET /api/v1/events` (filters: `result`, `name`, `device_id`, `since`, `until`, `limit`, `offset`)
- `GET /api/v1/events/stats?days=7`, `GET /api/v1/events/export.csv`
- `GET /api/v1/events/{id}`, `GET /api/v1/events/{id}/photo`
- `PATCH /api/v1/events/{id}` (label expected result), `DELETE /api/v1/events/{id}` (owner)
- `GET /api/v1/test-results`, `GET /api/v1/test-results/export.csv`
- `GET /api/v1/faces`, `POST /api/v1/faces/upload` (multipart `file` + `name`),
  `DELETE /api/v1/faces/{id}`, `DELETE /api/v1/faces` (owner)
- `GET /api/v1/device/status`, `GET /api/v1/device/health?hours=24`
- `POST /api/v1/device/commands` (owner, `{"command": "ARM|DISARM|SILENCE|CLEAR"}`)
- `GET /api/v1/device/command-log` (owner history)
- `GET /api/v1/audit` (owner)
- `WS /ws?token=<access_token>` — pushes `event`, `heartbeat`, `faces_changed`
- `GET /api/v1/health`

Device (header `X-Device-Key`, optional `X-Device-Id`):

- `POST /api/v1/recognize` — raw JPEG body → `{"result","name","latency_ms"}`
- `POST /api/v1/faces/enroll` — raw JPEG + `X-Face-Name`
- `POST /api/v1/faces/clear`
- `GET /api/v1/device/commands` — pending commands (`204` when none)
- `POST /api/v1/device/commands/ack` — `{"ids":[1,2]}`
- `POST /api/v1/device/heartbeat` — telemetry + `armed`

Event photos are read-only and served only through the authenticated
`GET /api/v1/events/{id}/photo` route (no public media mount). The WebSocket
`event` payload includes that `photo_url`.

## Layout

```
backend/
  app/
    main.py          app wiring, lifespan, middleware
    config.py        pydantic-settings
    database.py      engine/session/Base
    models.py        users, faces, events, devices, heartbeats, commands, audit
    schemas.py       request/response models
    security.py      hashing + JWT
    deps.py          auth dependencies (user role, device key)
    face_engine.py   real/stub recognition + enrollment embeddings
    storage.py       media file writes
    limits.py        sliding-window rate limiting
    ws.py, push.py   WebSocket manager, FCM (optional)
    routers/         auth, users, events, test_results, faces, device, device_api, audit, ws
  alembic/           migrations (0001_initial)
  tests/             pytest suite (stub engine)
```

## Notes

- Event photos are capped at 8 MB per request.
- `UNKNOWN` results trigger a push notification when FCM is configured.
- The device API tolerates `X-Device-Id` missing and falls back to `DEFAULT_DEVICE_ID`.
- Recognition quality depends on lighting and enrollment images; enroll 2–3
  samples per person for better accuracy, and keep `FACE_TOLERANCE` conservative.
