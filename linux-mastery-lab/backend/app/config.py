import secrets
import warnings
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from the environment (prefix LML_). No secrets live in the repository."""

    model_config = SettingsConfigDict(env_prefix="LML_", env_file=".env", extra="ignore")

    env: str = "dev"
    database_url: str = "sqlite:///./dev.db"
    secret_key: str = ""
    cors_origins: str = "http://localhost:5173"
    magic_link_base_url: str = "http://localhost:5173"
    magic_link_ttl_minutes: int = 15
    token_ttl_minutes: int = 60 * 24 * 7
    rate_limit_per_minute: int = 120
    auth_rate_limit_per_minute: int = 5
    max_sync_bytes: int = 2_000_000

    @field_validator("secret_key")
    @classmethod
    def _secret(cls, v: str, info) -> str:  # noqa: ANN001
        env = info.data.get("env", "dev")
        if v and v != "change-me":
            return v
        if env != "dev":
            raise ValueError("LML_SECRET_KEY must be set outside development")
        warnings.warn("LML_SECRET_KEY not set: using a random key for this process (dev only)", stacklevel=2)
        return secrets.token_urlsafe(48)

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
