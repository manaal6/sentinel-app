from __future__ import annotations

import jwt
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..database import SessionLocal
from ..models import User
from ..security import decode_token
from ..ws import manager

router = APIRouter(tags=["ws"])


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str | None = None) -> None:
    if not token:
        await websocket.close(code=4401)
        return

    try:
        claims = decode_token(token)
    except jwt.PyJWTError:
        await websocket.close(code=4401)
        return

    if claims.get("type") != "access":
        await websocket.close(code=4401)
        return

    user_id = int(claims.get("sub", 0))
    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        if user is None or not user.is_active:
            await websocket.close(code=4403)
            return
    finally:
        db.close()

    await manager.connect(websocket)
    try:
        await websocket.send_json({"type": "hello", "connections": manager.count})
        while True:
            message = await websocket.receive_text()
            if message == "ping":
                await websocket.send_text("pong")
            elif message == "close":
                break
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(websocket)
