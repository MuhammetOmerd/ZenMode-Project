"""
Logging Configuration
"""
import logging
import sys
from typing import Optional

from app.config import settings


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
        
        # Format based on environment
        if settings.DEBUG:
            format_str = "%(asctime)s | %(levelname)-8s | %(name)s:%(funcName)s:%(lineno)d | %(message)s"
        else:
            format_str = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
        
        formatter = logging.Formatter(format_str, datefmt="%Y-%m-%d %H:%M:%S")
        handler.setFormatter(formatter)
        logger.addHandler(handler)
        
        # Set level
        logger.setLevel(logging.DEBUG if settings.DEBUG else logging.INFO)
    
    return logger


# Default logger instance
logger = setup_logging()
