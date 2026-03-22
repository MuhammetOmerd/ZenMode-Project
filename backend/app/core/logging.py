"""
Logging Configuration
"""
import logging
import sys
from typing import Optional

from app.config import settings


# ─────────────────────────────────────────────────────────────
# Formatter'lar
# ─────────────────────────────────────────────────────────────

ACTIVITY_FORMAT = "%(asctime)s  %(message)s"
DEBUG_FORMAT    = "%(asctime)s | %(levelname)-8s | %(name)s:%(funcName)s:%(lineno)d | %(message)s"
PROD_FORMAT     = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
DATE_FORMAT     = "%Y-%m-%d %H:%M:%S"


def setup_logging(name: Optional[str] = None) -> logging.Logger:
    """
    Set up structured logging.

    Args:
        name: Logger name. Defaults to 'zenteam'.

    Returns:
        Configured logger instance.
    """
    logger = logging.getLogger(name or "zenteam")

    if not logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        fmt = DEBUG_FORMAT if settings.DEBUG else PROD_FORMAT
        handler.setFormatter(logging.Formatter(fmt, datefmt=DATE_FORMAT))
        logger.addHandler(handler)
        logger.setLevel(logging.DEBUG if settings.DEBUG else logging.INFO)

    return logger


def setup_activity_logging() -> logging.Logger:
    """
    Aktivite logger'ı — Docker loglarında insan dostu çıktı üretir.
    Örnek:  2026-03-22 10:05:01  📋 Yeni görev oluşturdu  │  Hamza  │  201  │  12ms
    """
    activity_logger = logging.getLogger("zenteam.activity")

    if not activity_logger.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(logging.Formatter(ACTIVITY_FORMAT, datefmt=DATE_FORMAT))
        activity_logger.addHandler(handler)
        activity_logger.setLevel(logging.DEBUG)
        # Üst logger'a iletme — çift log önlenir
        activity_logger.propagate = False

    return activity_logger


# Default logger instances
logger = setup_logging()
activity_logger = setup_activity_logging()
