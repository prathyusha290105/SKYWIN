"""Configuration management for the SKYWIN local agent service."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}
REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Runtime settings sourced from environment variables with safe local defaults.

    All network binding is restricted to loopback addresses to enforce
    SKYWIN's local-only architecture.
    """

    model_config = SettingsConfigDict(
        env_prefix="SKYWIN_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "SKYWIN Agent Service"
    version: str = "0.2.0"
    environment: str = "development"
    host: str = Field(default="127.0.0.1", description="Loopback bind host only.")
    port: int = Field(default=8765, ge=1024, le=65535)
    bridge_pipe_name: str = Field(
        default="skywin-bridge-v1",
        description="Local Windows named-pipe name for the SKYWIN C# bridge.",
    )
    bridge_auto_connect: bool = Field(
        default=True,
        description="Attempt non-blocking connection to the Windows bridge when querying status.",
    )
    log_level: str = "INFO"
    models_dir: Path = Field(default=REPO_ROOT / "models")
    allowed_origins: list[str] = Field(
        default_factory=lambda: [
            "http://127.0.0.1:5173",
            "http://localhost:5173",
        ]
    )

    @field_validator("host")
    @classmethod
    def validate_loopback_host(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in LOOPBACK_HOSTS:
            raise ValueError(
                f"Unsafe bind host '{value}'. SKYWIN backend must bind to a loopback address ({', '.join(sorted(LOOPBACK_HOSTS))})."
            )
        return normalized

    @field_validator("log_level")
    @classmethod
    def normalize_log_level(cls, value: str) -> str:
        level = value.strip().upper()
        if level not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
            raise ValueError(f"Unsupported log level: {value}")
        return level


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
