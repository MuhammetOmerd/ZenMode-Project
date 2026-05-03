from datetime import datetime, timedelta
import asyncio
from sqlalchemy import delete
from app.core.database import async_session_maker
from app.workers.celery_app import celery_app
from app.models.admin_audit_log import AdminAuditLog
from app.models.announcement_schedule import AnnouncementSchedule
from app.models.notification import Notification
from app.models.team import TeamMember
from app.models.team import Team
from app.models.user import User
from sqlalchemy import select
import logging

logger = logging.getLogger(__name__)

async def _purge_old_audit_logs():
    """Delete audit logs older than 6 months (180 days)."""
    async with async_session_maker() as db:
        try:
            six_months_ago = datetime.utcnow() - timedelta(days=180)
            result = await db.execute(
                delete(AdminAuditLog).where(AdminAuditLog.created_at < six_months_ago)
            )
            await db.commit()
            deleted_count = result.rowcount
            logger.info(f"Purged {deleted_count} old audit logs.")
            return deleted_count
        except Exception as e:
            await db.rollback()
            logger.error(f"Error purging old audit logs: {e}")
            return 0

@celery_app.task(name="auto_purge_audit_logs")
def auto_purge_audit_logs():
    """Celery task to automatically purge old audit logs."""
    loop = asyncio.get_event_loop()
    if loop.is_closed():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
    
    return loop.run_until_complete(_purge_old_audit_logs())


async def _dispatch_announcement(announcement_id: str) -> dict:
    async with async_session_maker() as db:
        announcement = (
            await db.execute(select(AnnouncementSchedule).where(AnnouncementSchedule.id == announcement_id))
        ).scalar_one_or_none()
        if not announcement:
            return {"status": "not_found", "announcement_id": announcement_id}
        if announcement.status != "scheduled":
            return {"status": "skipped", "announcement_id": announcement_id}

        notifications_to_create: list[Notification] = []
        if announcement.target_type == "all":
            teams = (await db.execute(select(Team.id))).scalars().all()
            for team_id in teams:
                notifications_to_create.append(
                    Notification(
                        team_id=str(team_id),
                        user_id=None,
                        message=announcement.message,
                        type="info",
                        is_read=False,
                    )
                )
        elif announcement.target_type == "team" and announcement.target_team_id:
            notifications_to_create.append(
                Notification(
                    team_id=str(announcement.target_team_id),
                    user_id=None,
                    message=announcement.message,
                    type="info",
                    is_read=False,
                )
            )
        else:
            return {"status": "invalid_target", "announcement_id": announcement_id}

        for notif in notifications_to_create:
            db.add(notif)

        announcement.status = "sent"
        announcement.sent_at = datetime.utcnow()
        db.add(announcement)
        await db.commit()
        return {"status": "sent", "announcement_id": announcement_id, "created": len(notifications_to_create)}


@celery_app.task(name="dispatch_scheduled_announcement")
def dispatch_scheduled_announcement(announcement_id: str):
    loop = asyncio.get_event_loop()
    if loop.is_closed():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
    return loop.run_until_complete(_dispatch_announcement(announcement_id))
