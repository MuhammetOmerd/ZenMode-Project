# backend/app/api/v1/dashboard.py
"""Dashboard API — summary stats scoped to a team."""
import json
from typing import Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from datetime import datetime, timezone, timedelta

from app.core.database import get_db
from app.core.redis import get_redis
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.api.dependencies import require_team_member
from app.models.team import TeamMember
from app.models.task import Task
from app.models.column import Column
from app.models.dashboard_stat import DashboardStat
from app.models.mood_entry import MoodEntry
from app.models.time_entry import TimeEntry
from app.models.reward import Reward
from app.models.sprint import Sprint, SprintBacklogItem

router = APIRouter()

_MOOD_LABELS = {
    1: {"label": "Çok Kötü", "emoji": "😫"},
    2: {"label": "Kötü",     "emoji": "😟"},
    3: {"label": "Normal",   "emoji": "😐"},
    4: {"label": "İyi",      "emoji": "😊"},
    5: {"label": "Çok İyi",  "emoji": "🤩"},
}


class StatUpsert(BaseModel):
    key: str
    value: Any


@router.get("/summary")
async def get_summary(
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
    redis=Depends(get_redis),
):
    """Returns computed summary from real task data + stored custom stats."""
    cache_key = f"dashboard:summary:{team_id}"
    cached = await redis.get(cache_key)
    if cached:
        return json.loads(cached)

    tasks_r = await db.execute(select(Task).where(Task.team_id == team_id))
    tasks = tasks_r.scalars().all()

    cols_r = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    columns = cols_r.scalars().all()

    total_tasks = len(tasks)
    done_col = next((c for c in columns if "tamamlan" in c.title.lower()), None)
    done_tasks = sum(1 for t in tasks if t.column_id == done_col.id) if done_col else 0
    completion_rate = round((done_tasks / total_tasks * 100) if total_tasks else 0)

    stats_r = await db.execute(select(DashboardStat).where(DashboardStat.team_id == team_id))
    custom_stats = {s.key: s.value for s in stats_r.scalars().all()}

    result = {
        "global": {
            "totalTasks": total_tasks,
            "doneTasks": done_tasks,
            "completionRate": completion_rate,
            "healthScore": custom_stats.get("healthScore", completion_rate),
            "healthTrend": custom_stats.get("healthTrend", "+0%"),
        },
        "columns": [
            {"id": c.id, "title": c.title, "count": sum(1 for t in tasks if t.column_id == c.id)}
            for c in columns
        ],
    }

    await redis.setex(cache_key, 60, json.dumps(result))
    return result


@router.post("/stats/upsert")
async def upsert_stat(
    team_id: str,
    body: StatUpsert,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Upsert a custom dashboard stat for a team."""
    stmt = pg_insert(DashboardStat).values(
        team_id=team_id, key=body.key, value=body.value
    ).on_conflict_do_update(
        constraint="uq_dashboard_stats_team_key",
        set_={"value": body.value}
    )
    await db.execute(stmt)
    await db.commit()
    return {"ok": True}


@router.get("/my-day")
async def get_my_day(
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
    redis=Depends(get_redis),
):
    """Returns all personal 'My Day' data for the current user in one request."""
    cache_key = f"dashboard:my_day:{current_user.id}:{team_id}"
    cached = await redis.get(cache_key)
    if cached:
        return json.loads(cached)
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_date = datetime.now(timezone.utc).date()
    # TaskPriority is str+Enum so dict keys match either way
    PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2, "urgent": 0}

    # ── Tasks ──────────────────────────────────────────────────────
    tasks_r = await db.execute(
        select(Task, Column.title.label("col_title"))
        .join(Column, Task.column_id == Column.id)
        .where(Task.assignee_id == current_user.id)
        .where(Task.team_id == team_id)
    )
    all_task_rows = tasks_r.all()

    done_rows = [r for r in all_task_rows if "tamamlan" in (r.col_title or "").lower()]
    active_rows = [r for r in all_task_rows if "tamamlan" not in (r.col_title or "").lower()]
    active_rows.sort(key=lambda r: PRIORITY_ORDER.get(str(r.Task.priority or ""), 3))

    task_list = [
        {
            "id": r.Task.id,
            "title": r.Task.title,
            "priority": str(r.Task.priority) if r.Task.priority else None,
            "column_title": r.col_title,
        }
        for r in active_rows
    ]

    # ── Mood ───────────────────────────────────────────────────────
    mood_today_r = await db.execute(
        select(MoodEntry)
        .where(MoodEntry.user_id == current_user.id)
        .where(MoodEntry.date == today_str)
        .limit(1)
    )
    mood_today = mood_today_r.scalar_one_or_none()

    # Build last 7 day strings
    week_days = [
        (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        for i in range(6, -1, -1)
    ]
    # Single query for all 7 days
    week_r = await db.execute(
        select(MoodEntry.date, MoodEntry.score)
        .where(MoodEntry.user_id == current_user.id)
        .where(MoodEntry.date.in_(week_days))
    )
    week_map = {row.date: row.score for row in week_r.all()}
    week_scores = [week_map.get(day) for day in week_days]

    # ── Time ───────────────────────────────────────────────────────
    time_r = await db.execute(
        select(TimeEntry)
        .where(TimeEntry.user_id == current_user.id)
        .where(TimeEntry.date == today_str)
    )
    time_entries = time_r.scalars().all()

    active_entry = next((e for e in time_entries if e.is_running), None)
    completed_minutes = sum(e.duration_minutes for e in time_entries if not e.is_running)

    running_minutes = 0.0
    if active_entry and active_entry.start_time:
        start = active_entry.start_time
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        running_minutes = (datetime.now(timezone.utc) - start).total_seconds() / 60

    # ── XP ────────────────────────────────────────────────────────
    rewards_r = await db.execute(
        select(Reward)
        .where(Reward.user_id == current_user.id)
        .where(Reward.team_id == team_id)
    )
    rewards = rewards_r.scalars().all()

    total_points = sum(r.points for r in rewards)
    level = total_points // 500
    today_points = sum(
        r.points for r in rewards
        if r.created_at and r.created_at.date() == today_date
    )

    # ── Sprint ────────────────────────────────────────────────────
    sprint_r = await db.execute(
        select(Sprint)
        .where(Sprint.team_id == team_id)
        .where(Sprint.status == "active")
        .order_by(Sprint.created_at.desc())
        .limit(1)
    )
    active_sprint = sprint_r.scalar_one_or_none()

    sprint_data = None
    if active_sprint:
        items_r = await db.execute(
            select(SprintBacklogItem)
            .where(SprintBacklogItem.sprint_id == active_sprint.id)
        )
        items = items_r.scalars().all()
        try:
            from datetime import date as date_cls
            end_date = date_cls.fromisoformat(active_sprint.end_date)
            days_left = max(0, (end_date - today_date).days)
        except (ValueError, TypeError):
            days_left = 0

        sprint_data = {
            "name": active_sprint.name,
            "total_items": len(items),
            "completed_items": sum(1 for item in items if item.column == "done"),
            "days_left": days_left,
        }

    result = {
        "tasks": {
            "mine": task_list,
            "total": len(active_rows),
            "completed": len(done_rows),
        },
        "mood": {
            "today": mood_today.score if mood_today else None,
            "today_emoji": _MOOD_LABELS.get(mood_today.score, {}).get("emoji") if mood_today else None,
            "week": week_scores,
        },
        "time": {
            "today_minutes": round(completed_minutes + running_minutes),
            "active_entry": {
                "task_id": active_entry.task_id,
                "task_title": active_entry.task_title or "",
                "start_time": active_entry.start_time.isoformat()
                    if active_entry.start_time else None,
            } if active_entry else None,
        },
        "xp": {
            "total_points": total_points,
            "level": level,
            "today_points": today_points,
            "next_level_points": (level + 1) * 500,
            "badges_count": len(rewards),
        },
        "sprint": sprint_data,
    }

    await redis.setex(cache_key, 30, json.dumps(result))
    return result
