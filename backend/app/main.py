from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select

from . import __version__
from .config import get_settings
from .database import Base, SessionLocal, engine
from .face_engine import mode as engine_mode
from .logging_conf import setup_logging
from .models import User
from .routers import audit, auth, device, device_api, events, faces, test_results, users, ws
from .security import hash_password
from .storage import media_root

setup_logging()
logger = logging.getLogger("sentinel")
settings = get_settings()


def seed_owner() -> None:
    if not settings.seed_on_startup:
        return
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            owner = User(
                email=settings.seed_owner_email,
                hashed_password=hash_password(settings.seed_owner_password),
                role="owner",
            )
            db.add(owner)
            db.commit()
            logger.info("Seeded owner account: %s", settings.seed_owner_email)
            if settings.env.lower() == "prod" and settings.seed_owner_password == "changeme123":
                logger.warning("Default owner password in use — change it immediately")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    media_root()
    if settings.auto_create_db:
        Base.metadata.create_all(bind=engine)
        logger.info("Database schema ensured")
    seed_owner()
    logger.info("%s v%s started (face engine=%s)", settings.app_name, __version__, engine_mode())
    yield


app = FastAPI(title=settings.app_name, version=__version__, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_context(request: Request, call_next):
    request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        logger.exception(
            "unhandled error",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": 500,
            },
        )
        raise
    duration_ms = int((time.perf_counter() - started) * 1000)
    logger.info(
        "%s %s %s %dms",
        request.method,
        request.url.path,
        response.status_code,
        duration_ms,
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "status": response.status_code,
        },
    )
    response.headers["X-Request-ID"] = request_id
    return response


@app.get("/api/v1/health", tags=["meta"])
def health() -> dict:
    db_ok = True
    try:
        db = SessionLocal()
        try:
            db.execute(select(func.count(User.id)))
        finally:
            db.close()
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "app": settings.app_name,
        "version": __version__,
        "face_engine": engine_mode(),
        "database": "ok" if db_ok else "error",
    }


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(events.router)
app.include_router(faces.router)
app.include_router(device.router)
app.include_router(device_api.router)
app.include_router(test_results.router)
app.include_router(audit.router)
app.include_router(ws.router)
