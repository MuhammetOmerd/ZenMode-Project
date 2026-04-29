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
        "app.workers.admin_tasks",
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
        "auto-purge-audit-logs-monthly": {
            "task": "auto_purge_audit_logs",
            "schedule": crontab(day_of_month='1', hour=2, minute=0),  # Run 1st of every month at 02:00 UTC
            "options": {"queue": "default"},
        },
    },
)
