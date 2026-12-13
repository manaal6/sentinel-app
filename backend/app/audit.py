from __future__ import annotations

from sqlalchemy.orm import Session

from .models import AuditLog


def log_audit(db: Session, actor: str, action: str, detail: str | None = None) -> None:
    db.add(AuditLog(actor=actor, action=action, detail=detail))
    db.commit()
