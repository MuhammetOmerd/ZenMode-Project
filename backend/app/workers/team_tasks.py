"""
Team maintenance background tasks — auto-purge and notifications.

Auto-Purge: Permanently deletes teams (and related data) that have been
soft-deleted for longer than the configured retention period (default 30 days).

Freeze Notification: Sends simulated email notifications to team members
when their team is frozen or unfrozen by an admin.
"""
import logging
from datetime import datetime, timedelta

from app.workers.celery_app import celery_app

_logger = logging.getLogger("zenteam.workers.team_tasks")

# ────────────────────────────────────────────────────────────────────
# Auto-Purge: permanently remove teams deleted more than N days ago
# ────────────────────────────────────────────────────────────────────

AUTO_PURGE_RETENTION_DAYS = 30


@celery_app.task(name="auto_purge_deleted_teams")
def auto_purge_deleted_teams():
    """
    Permanently delete teams that have been soft-deleted for more than
    AUTO_PURGE_RETENTION_DAYS days.

    Cascade removes:
      1. All tasks belonging to the team
      2. All columns belonging to the team
      3. All team_members rows for the team
      4. All activity_logs for the team
      5. The team itself

    This is scheduled via Celery Beat to run once per day.
    """
    import asyncio
    asyncio.run(_async_purge())


async def _async_purge():
    """Async implementation of the purge logic."""
    from sqlalchemy import select, delete
    from app.core.database import async_session_maker
    from app.models.team import Team, TeamMember
    from app.models.task import Task
    from app.models.column import Column
    from app.models.activity_log import ActivityLog

    cutoff = datetime.utcnow() - timedelta(days=AUTO_PURGE_RETENTION_DAYS)

    _logger.info("=" * 60)
    _logger.info(f"AUTO-PURGE: Başlatılıyor (kesme tarihi: {cutoff.isoformat()})")

    async with async_session_maker() as db:
        # Find all teams that have been soft-deleted before the cutoff
        result = await db.execute(
            select(Team).where(
                Team.status == "deleted",
                Team.deleted_at.isnot(None),
                Team.deleted_at <= cutoff,
            )
        )
        teams_to_purge = result.scalars().all()

        if not teams_to_purge:
            _logger.info("AUTO-PURGE: Kalıcı olarak silinecek takım bulunamadı.")
            _logger.info("=" * 60)
            return {"purged_teams": 0}

        total_tasks = 0
        total_columns = 0
        total_members = 0
        total_logs = 0

        for team in teams_to_purge:
            tid = team.id
            _logger.info(f"  Siliniyor: {team.name} (ID: {tid}, deleted_at: {team.deleted_at})")

            # 1. Delete tasks
            r = await db.execute(delete(Task).where(Task.team_id == tid))
            total_tasks += r.rowcount

            # 2. Delete columns
            r = await db.execute(delete(Column).where(Column.team_id == tid))
            total_columns += r.rowcount

            # 3. Delete team members
            r = await db.execute(delete(TeamMember).where(TeamMember.team_id == tid))
            total_members += r.rowcount

            # 4. Delete activity logs
            r = await db.execute(delete(ActivityLog).where(ActivityLog.team_id == tid))
            total_logs += r.rowcount

            # 5. Delete the team itself
            await db.delete(team)

        await db.commit()

        _logger.info(f"AUTO-PURGE TAMAMLANDI:")
        _logger.info(f"  Takımlar:  {len(teams_to_purge)}")
        _logger.info(f"  Görevler:  {total_tasks}")
        _logger.info(f"  Kolonlar:  {total_columns}")
        _logger.info(f"  Üyelikler: {total_members}")
        _logger.info(f"  Log kayıtları: {total_logs}")
        _logger.info("=" * 60)

        return {
            "purged_teams": len(teams_to_purge),
            "purged_tasks": total_tasks,
            "purged_columns": total_columns,
            "purged_members": total_members,
            "purged_logs": total_logs,
        }


# ────────────────────────────────────────────────────────────────────
# Freeze / Unfreeze Notification (simulated email + WebSocket)
# ────────────────────────────────────────────────────────────────────

@celery_app.task(name="send_team_freeze_notification")
def send_team_freeze_notification(
    team_name: str,
    team_id: str,
    is_frozen: bool,
    member_emails: list[str],
):
    """
    Simulate sending email notifications to all team members when
    their team is frozen or unfrozen.

    In a real-world scenario this would use SMTP or an email API like
    SendGrid, Mailgun, etc.
    """
    _logger.info("=" * 60)
    action = "DONDURULDU 🧊" if is_frozen else "ÇÖZÜLDÜ ☀️"
    _logger.info(f"TAKIM BİLDİRİMİ: [{team_name}] {action}")

    if is_frozen:
        subject = f"Takımınız Donduruldu: {team_name}"
        body = (
            f"Merhaba,\n\n"
            f"'{team_name}' takımınız bir yönetici tarafından dondurulmuştur.\n"
            f"Takım verilerinizi görüntüleyebilirsiniz ancak yeni görev ekleyemez, "
            f"üye davet edemez veya değişiklik yapamazsınız.\n\n"
            f"Sorularınız için sistem yöneticinize başvurun."
        )
    else:
        subject = f"Takımınız Yeniden Aktif: {team_name}"
        body = (
            f"Merhaba,\n\n"
            f"'{team_name}' takımınız yeniden aktif edilmiştir.\n"
            f"Artık görev oluşturabilir, üye davet edebilir ve "
            f"tüm takım özelliklerini kullanabilirsiniz."
        )

    for email in member_emails:
        _logger.info(f"  📧 Kime: {email}")
        _logger.info(f"     Konu: {subject}")

    _logger.info(f"  Toplam alıcı: {len(member_emails)}")
    _logger.info("=" * 60)

    # Also publish a WebSocket event so online clients get instant feedback
    import asyncio
    asyncio.run(_publish_ws_freeze_event(team_id, team_name, is_frozen))

    return {
        "status": "simulated",
        "team": team_name,
        "action": "frozen" if is_frozen else "unfrozen",
        "recipients": len(member_emails),
    }


async def _publish_ws_freeze_event(team_id: str, team_name: str, is_frozen: bool):
    """Publish a freeze/unfreeze event to the team's Redis channel."""
    import json
    import redis.asyncio as aioredis
    from app.config import settings

    try:
        client = aioredis.from_url(
            settings.REDIS_URL, encoding="utf-8", decode_responses=True
        )
        payload = json.dumps({
            "type": "team.status_changed",
            "payload": {
                "team_id": team_id,
                "team_name": team_name,
                "status": "frozen" if is_frozen else "active",
                "message": (
                    f"'{team_name}' takımı donduruldu. Sadece okuma yapabilirsiniz."
                    if is_frozen else
                    f"'{team_name}' takımı tekrar aktif edildi."
                ),
            },
            "timestamp": datetime.utcnow().isoformat(),
        })
        await client.publish(f"zenmode:team:{team_id}", payload)
        await client.aclose()
    except Exception as e:
        _logger.warning(f"WebSocket freeze notification yayınlanamadı: {e}")
