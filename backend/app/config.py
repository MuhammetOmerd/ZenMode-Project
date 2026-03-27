"""
Application Configuration using Pydantic Settings
"""
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # App
    DEBUG: bool = True
    SECRET_KEY: str = "super-secret-key-change-in-production"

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

    class Config:
        env_file = ".env"
        case_sensitive = True

    @property
    def is_supabase(self) -> bool:
        """True if the active database is Supabase."""
        return "supabase.co" in self.DATABASE_URL or "pooler.supabase.com" in self.DATABASE_URL


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


settings = get_settings()
