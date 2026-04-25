"""
Celery Application
"""
from celery import Celery

from app.config import settings

celery_app = Celery(
    "zenteam",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.ai_tasks", "app.workers.email_tasks"]
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
)
