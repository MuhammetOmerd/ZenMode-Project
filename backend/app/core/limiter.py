# backend/app/core/limiter.py
"""Shared slowapi rate limiter instance.

Import `limiter` wherever you need the @limiter.limit decorator, and
import `_rate_limit_exceeded_handler` to register it on the FastAPI app.
"""
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from fastapi import Request
from fastapi.responses import JSONResponse

limiter = Limiter(key_func=get_remote_address)


async def _rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={"detail": "Çok fazla istek gönderildi. Lütfen bir süre bekleyin."},
    )
