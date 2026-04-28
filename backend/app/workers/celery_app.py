"""
Celery Application
"""
from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery(
    "zenteam",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=[
        "app.workers.ai_tasks",
        "app.workers.email_tasks",
        "app.workers.team_tasks",
    ]
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    # Celery Beat schedule — periodic tasks
    beat_schedule={
        "auto-purge-deleted-teams-daily": {
            "task": "auto_purge_deleted_teams",
            "schedule": crontab(hour=3, minute=0),  # Run daily at 03:00 UTC
            "options": {"queue": "default"},
        },
    },
)
