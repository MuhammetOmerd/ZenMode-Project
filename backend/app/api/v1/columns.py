# backend/app/api/v1/columns.py
"""Columns API — Kanban board columns scoped to a team."""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.api.dependencies import require_team_member
from app.models.user import User
from app.models.team import TeamMember
from app.models.column import Column
from app.models.task import Task
from app.services.event_publisher import publish_event

router = APIRouter()


class ColumnOut(BaseModel):
    id: str
    title: str
    position: int
    team_id: str
    created_at: str
    updated_at: str

    model_config = {"from_attributes": True}


class ColumnCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    position: Optional[int] = 0


class ColumnUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    position: Optional[int] = None


def _col_out(col: Column) -> dict:
    return {
        "id": col.id,
        "title": col.title,
        "position": col.position,
        "team_id": col.team_id,
        "created_at": col.created_at.isoformat(),
        "updated_at": col.updated_at.isoformat(),
    }


@router.get("", response_model=List[ColumnOut])
async def list_columns(
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    return [_col_out(c) for c in result.scalars().all()]


@router.post("", status_code=201, response_model=ColumnOut)
async def create_column(
    team_id: str,
    body: ColumnCreate,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    col = Column(team_id=team_id, title=body.title, position=body.position)
    db.add(col)
    await db.commit()
    await db.refresh(col)
    await publish_event(team_id, "column.created", _col_out(col), user_id=current_user.id)
    return _col_out(col)


@router.put("/{col_id}", response_model=ColumnOut)
async def update_column(
    col_id: str,
    team_id: str,
    body: ColumnUpdate,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Column).where(Column.id == col_id, Column.team_id == team_id)
    )
    col = result.scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Kolon bulunamadı")
    if body.title is not None:
        col.title = body.title
    if body.position is not None:
        col.position = body.position
    await db.commit()
    await db.refresh(col)
    await publish_event(team_id, "column.updated", _col_out(col), user_id=current_user.id)
    return _col_out(col)


@router.delete("/{col_id}", status_code=204)
async def delete_column(
    col_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Column).where(Column.id == col_id, Column.team_id == team_id)
    )
    col = result.scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Kolon bulunamadı")
    # Detach tasks from this column before deleting (prevents FK constraint error)
    await db.execute(update(Task).where(Task.column_id == col_id).values(column_id=None))
    await db.delete(col)
    await db.commit()
    await publish_event(team_id, "column.deleted", {"col_id": col_id}, user_id=current_user.id)
