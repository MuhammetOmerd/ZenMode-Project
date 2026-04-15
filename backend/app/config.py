"""
Application Configuration using Pydantic Settings
"""
from functools import lru_cache
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings

_INSECURE_DEFAULT = "super-secret-key-change-in-production"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # App
    DEBUG: bool = True

    # SECRET_KEY must be set to a strong random value in production.
    # Generate one with:  python -c "import secrets; print(secrets.token_hex(32))"
    # In development the insecure default is tolerated; production startup will
    # refuse to run with it (see validator below).
    SECRET_KEY: str = _INSECURE_DEFAULT

    # Database
    # Local:    postgresql+asyncpg://zenteam:zenteam123@localhost:5432/zenteam
    # Supabase: postgresql+asyncpg://postgres:[pw]@db.[ref].supabase.co:5432/postgres
    DATABASE_URL: str = "postgresql+asyncpg://zenteam:zenteam123@localhost:5432/zenteam"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # OpenAI
    OPENAI_API_KEY: str = ""

    # CORS — comma-separated list of allowed origins.
    # Default covers local development; override in production .env:
    #   ALLOWED_ORIGINS=https://app.yourcompany.com,https://yourcompany.com
    ALLOWED_ORIGINS: str = (
        "http://localhost:3000,"
        "http://localhost:3001,"
        "http://localhost:3002,"
        "http://127.0.0.1:3000,"
        "http://127.0.0.1:3001,"
        "http://127.0.0.1:3002,"
        "http://frontend:3000,"
        "http://frontend:3002"
    )

    class Config:
        env_file = ".env"
        case_sensitive = True

    # ── Validators ────────────────────────────────────────────────────────────

    @field_validator("SECRET_KEY")
    @classmethod
    def secret_key_must_be_strong(cls, v: str, info: object) -> str:  # type: ignore[override]
        """Refuse to start in production with the known-insecure default key."""
        import os
        if v == _INSECURE_DEFAULT and not os.getenv("DEBUG", "true").lower() in ("1", "true"):
            raise ValueError(
                "SECRET_KEY is set to the insecure default. "
                "Generate a strong key: python -c \"import secrets; print(secrets.token_hex(32))\""
            )
        return v

    # ── Helpers ───────────────────────────────────────────────────────────────

    @property
    def allowed_origins_list(self) -> List[str]:
        """Parse ALLOWED_ORIGINS into a list, stripping whitespace."""
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @property
    def is_supabase(self) -> bool:
        """True if the active database is Supabase."""
        return "supabase.co" in self.DATABASE_URL or "pooler.supabase.com" in self.DATABASE_URL


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


settings = get_settings()
