"""
FastAPI Application Factory
"""
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app.config import settings
from app.api.router import api_router
from app.core.middleware import HumanReadableLogMiddleware, RequestIDMiddleware
from app.core.logging import setup_activity_logging
from app.core.limiter import limiter, _rate_limit_exceeded_handler

_logger = logging.getLogger("zenteam")

# Aktivite logger'ı başlat
setup_activity_logging()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(
        title="ZenTeam API",
        description="Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi",
        version="0.1.0",
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        redirect_slashes=False,
    )

    # Attach limiter state — slowapi reads app.state.limiter via its middleware
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    # ── Global exception handlers ─────────────────────────────────────────────
    # Catches unhandled exceptions so stack traces never reach the client.
    # Without this, FastAPI returns a bare 500 that may expose internal details.

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        _logger.error(
            "Unhandled exception on %s %s: %s",
            request.method,
            request.url.path,
            exc,
            exc_info=True,
        )
        return JSONResponse(
            status_code=500,
            content={"detail": "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin."},
        )

    # ── Middleware stack ──────────────────────────────────────────────────────
    # Starlette processes middleware in reverse-add order (last added = outermost).
    # Desired order (outermost → innermost):
    #   RequestID → HumanReadableLog → CORS → route handler
    app.add_middleware(HumanReadableLogMiddleware)
    app.add_middleware(RequestIDMiddleware)

    # CORS — origins come from settings so production can override via env var:
    #   ALLOWED_ORIGINS=https://app.yourcompany.com,https://yourcompany.com
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Routes ────────────────────────────────────────────────────────────────
    app.include_router(api_router, prefix="/api")

    @app.get("/health")
    async def health_check():
        """Health check endpoint."""
        return {"status": "healthy", "version": "0.1.0"}

    return app


app = create_app()
