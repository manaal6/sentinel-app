"""Create tables and seed the owner account. Usage: python seed.py [--demo]"""
from __future__ import annotations

import sys

from sqlalchemy import select

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import User
from app.security import hash_password


def main() -> None:
    settings = get_settings()
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        existing = db.scalar(select(User).where(User.email == settings.seed_owner_email))
        if existing is None:
            db.add(
                User(
                    email=settings.seed_owner_email,
                    hashed_password=hash_password(settings.seed_owner_password),
                    role="owner",
                )
            )
            print(f"created owner {settings.seed_owner_email}")
        else:
            print(f"owner {settings.seed_owner_email} already exists")

        if "--demo" in sys.argv:
            email = "viewer@example.com"
            if db.scalar(select(User).where(User.email == email)) is None:
                db.add(
                    User(
                        email=email,
                        hashed_password=hash_password("viewer1234"),
                        role="viewer",
                    )
                )
                print(f"created viewer {email} / viewer1234")

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main()
