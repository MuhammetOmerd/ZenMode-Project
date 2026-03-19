# backend/app/api/v1/activity.py
"""Activity Log API — audit trail scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.activity_log import ActivityLog

router = APIRouter()


class ActivityCreate(BaseModel):
    model_config = {"populate_by_name": True}

    action: str = Field(..., min_length=1, max_length=200)
    entity_type: Optional[str] = None
    entity_id: Optional[str] = None
    metadata_: Optional[dict] = Field(None, alias="metadata")  # frontend sends "metadata"


def _out(a: ActivityLog) -> dict:
    return {
        "id": a.id, "action": a.action, "entity_type": a.entity_type,
        "entity_id": a.entity_id, "metadata": a.metadata_,
        "user_id": a.user_id, "team_id": a.team_id,
        "created_at": a.created_at.isoformat(),
    }


@router.get("")
async def list_activity(
    team_id: str,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(ActivityLog)
        .where(ActivityLog.team_id == team_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
    )
    return [_out(a) for a in r.scalars().all()]


@router.post("", status_code=201)
async def log_activity(
    team_id: str,
    body: ActivityCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    log = ActivityLog(
        team_id=team_id,
        user_id=current_user.id,
        action=body.action,
        entity_type=body.entity_type,
        entity_id=body.entity_id,
        metadata_=body.metadata_,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return _out(log)
