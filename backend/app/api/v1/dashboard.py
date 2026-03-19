# backend/app/api/v1/dashboard.py
"""Dashboard API — summary stats scoped to a team."""
from typing import Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task
from app.models.column import Column
from app.models.dashboard_stat import DashboardStat

router = APIRouter()


class StatUpsert(BaseModel):
    key: str
    value: Any


@router.get("/summary")
async def get_summary(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Returns computed summary from real task data + stored custom stats."""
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

    # Fetch custom stored stats
    stats_r = await db.execute(select(DashboardStat).where(DashboardStat.team_id == team_id))
    custom_stats = {s.key: s.value for s in stats_r.scalars().all()}

    return {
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


@router.post("/stats/upsert")
async def upsert_stat(
    team_id: str,
    body: StatUpsert,
    current_user: User = Depends(get_current_user),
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
