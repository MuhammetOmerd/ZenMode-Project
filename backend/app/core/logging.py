"""
Logging Configuration

In DEBUG mode: human-readable text format (easy to read in a terminal).
In production:  JSON format (structured, parseable by Datadog / Loki / CloudWatch).

Each JSON log line includes: timestamp, level, logger, message, and — when
available — the request_id injected by RequestIDMiddleware.
"""
import json
import logging
import sys
from contextvars import ContextVar
from datetime import datetime, timezone
from typing import Optional

from app.config import settings


# ─────────────────────────────────────────────────────────────
# Request-ID context variable
# ─────────────────────────────────────────────────────────────

# Populated by RequestIDMiddleware for the lifetime of each request.
# Any code that imports this var and calls .get() will see the current
# request's ID without needing to pass it down through function args.
request_id_var: ContextVar[str] = ContextVar("request_id", default="-")


# ─────────────────────────────────────────────────────────────
# Formatters
# ─────────────────────────────────────────────────────────────

ACTIVITY_FORMAT = "%(asctime)s  %(message)s"
DEBUG_FORMAT    = "%(asctime)s | %(levelname)-8s | %(name)s:%(funcName)s:%(lineno)d | %(message)s"
DATE_FORMAT     = "%Y-%m-%d %H:%M:%S"


class JSONFormatter(logging.Formatter):
    """
    Emit each log record as a single JSON object on stdout.
    Includes request_id when set by RequestIDMiddleware.
    """

    def format(self, record: logging.LogRecord) -> str:  # type: ignore[override]
        payload: dict = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": request_id_var.get("-"),
        }
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def setup_logging(name: Optional[str] = None) -> logging.Logger:
    """
    Set up logging.

    DEBUG mode  → human-readable text (terminal-friendly).
    Production  → JSON (log aggregator-friendly).
    """
    logger = logging.getLogger(name or "zenteam")

    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        if settings.DEBUG:
            handler.setFormatter(logging.Formatter(DEBUG_FORMAT, datefmt=DATE_FORMAT))
        else:
            handler.setFormatter(JSONFormatter())
        logger.addHandler(handler)
        logger.setLevel(logging.DEBUG if settings.DEBUG else logging.INFO)

    return logger


def setup_activity_logging() -> logging.Logger:
    """
    Aktivite logger'ı.

    DEBUG → insan dostu metin:  2026-03-22 10:05:01  📋 Yeni görev oluşturdu  │  Hamza
    Prod  → JSON (diğer loglarla aynı format, ayrıştırılabilir).
    """
    activity_logger = logging.getLogger("zenteam.activity")

    if not activity_logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        if settings.DEBUG:
            handler.setFormatter(logging.Formatter(ACTIVITY_FORMAT, datefmt=DATE_FORMAT))
        else:
            handler.setFormatter(JSONFormatter())
        activity_logger.addHandler(handler)
        activity_logger.setLevel(logging.DEBUG)
        # Üst logger'a iletme — çift log önlenir
        activity_logger.propagate = False

    return activity_logger


# Default logger instances
logger = setup_logging()
activity_logger = setup_activity_logging()
