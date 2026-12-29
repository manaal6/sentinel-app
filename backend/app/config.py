from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Sentinel"
    env: str = "dev"
    database_url: str = "sqlite:///./sentinel.db"
    auto_create_db: bool = True
    seed_on_startup: bool = True

    jwt_secret: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 720
    refresh_token_days: int = 14

    seed_owner_email: str = "owner@example.com"
    seed_owner_password: str = "changeme123"

    device_api_key: str = "dev-device-key"
    default_device_id: str = "sentinel-01"

    media_dir: str = "media"
    media_storage: str = "disk"  # disk | db

    face_engine: str = "auto"  # auto | real | stub
    face_tolerance: float = 0.53
    face_margin: float = 0.03
    face_stub_result: str = "NOFACE"

    fcm_credentials: str = ""
    fcm_topic: str = "sentinel-alerts"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    login_rate_limit: int = 10
    device_rate_limit: int = 240
    rate_window_seconds: int = 60

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
