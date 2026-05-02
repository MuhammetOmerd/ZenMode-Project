from datetime import datetime, timedelta
import asyncio
from sqlalchemy import delete
from app.core.database import async_session_maker
from app.workers.celery_app import celery_app
from app.models.admin_audit_log import AdminAuditLog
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
