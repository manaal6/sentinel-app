from __future__ import annotations

import json

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    Header,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import Response
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from ..audit import log_audit
from ..database import get_db
from ..deps import get_current_user, require_owner, verify_device_key
from ..face_engine import FaceError, compute_encodings
from ..models import Face, User
from ..schemas import FaceEnrollResponse, FaceOut
from ..storage import delete_media, media_response, save_face_image
from ..ws import manager

router = APIRouter(prefix="/api/v1/faces", tags=["faces"])


@router.get("", response_model=list[FaceOut])
def list_faces(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[Face]:
    return db.query(Face).order_by(Face.name, Face.id).all()


@router.post("/upload", response_model=FaceEnrollResponse, status_code=status.HTTP_201_CREATED)
async def upload_face(
    file: UploadFile = File(...),
    name: str = Form(...),
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> FaceEnrollResponse:
    clean_name = name.strip()
    if not 1 <= len(clean_name) <= 64:
        raise HTTPException(status_code=400, detail="name must be 1-64 characters")

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="empty image")

    try:
        encoding = await run_in_threadpool(compute_encodings, data)
    except FaceError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    image_path = save_face_image(clean_name, data)
    face = Face(
        name=clean_name,
        encoding=json.dumps(encoding),
        image_path=image_path,
        created_by=actor.email,
    )
    db.add(face)
    db.commit()
    db.refresh(face)

    log_audit(db, actor.email, "face.enroll", f"{clean_name} (app)")
    await manager.broadcast({"type": "faces_changed", "count": db.query(Face).count()})
    return FaceEnrollResponse(name=face.name, id=face.id)


@router.get("/{face_id}/photo")
def get_face_photo(
    face_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> Response:
    face = db.get(Face, face_id)
    if face is None or not face.image_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    return media_response(face.image_path)


@router.delete("/{face_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
async def delete_face(
    face_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> None:
    face = db.get(Face, face_id)
    if face is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Face not found")
    delete_media(face.image_path)
    name = face.name
    db.delete(face)
    db.commit()
    log_audit(db, actor.email, "face.delete", f"{name} id={face_id}")
    await manager.broadcast({"type": "faces_changed", "count": db.query(Face).count()})


@router.delete("", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
async def clear_faces(
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> None:
    faces = db.query(Face).all()
    for face in faces:
        delete_media(face.image_path)
        db.delete(face)
    db.commit()
    log_audit(db, actor.email, "face.clear", f"count={len(faces)}")
    await manager.broadcast({"type": "faces_changed", "count": 0})


# â”€â”€ Device-authenticated endpoints (called by the ESP32-CAM) â”€â”€
@router.post("/enroll", response_model=FaceEnrollResponse, status_code=status.HTTP_201_CREATED)
async def device_enroll(
    request: Request,
    name: str = Header(..., alias="X-Face-Name"),
    device_id: str = Depends(verify_device_key),
    db: Session = Depends(get_db),
) -> FaceEnrollResponse:
    clean_name = name.strip()
    if not 1 <= len(clean_name) <= 64:
        raise HTTPException(status_code=400, detail="X-Face-Name must be 1-64 characters")

    data = await request.body()
    if not data:
        raise HTTPException(status_code=400, detail="empty image")

    try:
        encoding = await run_in_threadpool(compute_encodings, data)
    except FaceError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    image_path = save_face_image(clean_name, data)
    face = Face(
        name=clean_name,
        encoding=json.dumps(encoding),
        image_path=image_path,
        created_by=device_id,
    )
    db.add(face)
    db.commit()
    db.refresh(face)

    log_audit(db, device_id, "face.enroll", f"{clean_name} (device)")
    await manager.broadcast({"type": "faces_changed", "count": db.query(Face).count()})
    return FaceEnrollResponse(name=face.name, id=face.id)


@router.post("/clear")
async def device_clear(
    device_id: str = Depends(verify_device_key),
    db: Session = Depends(get_db),
) -> dict:
    faces = db.query(Face).all()
    for face in faces:
        delete_media(face.image_path)
        db.delete(face)
    db.commit()
    log_audit(db, device_id, "face.clear", f"count={len(faces)} (device)")
    await manager.broadcast({"type": "faces_changed", "count": 0})
    return {"cleared": len(faces)}
