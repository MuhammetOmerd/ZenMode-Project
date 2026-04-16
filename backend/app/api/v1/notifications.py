# backend/app/api/v1/notifications.py
"""Notifications API — scoped to a team."""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update, delete

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.notification import Notification
from app.api.dependencies import require_team_member
from app.models.team import TeamMember

router = APIRouter()


class NotifCreate(BaseModel):
    message: str = Field(..., min_length=1)
    type: Optional[str] = "info"
    user_id: Optional[str] = None


class NotifOut(BaseModel):
    id: str
    message: str
    type: str
    is_read: int
    user_id: Optional[str] = None
    team_id: str
    created_at: str


class UnreadCountOut(BaseModel):
    count: int


def _out(n: Notification) -> dict:
    return {
        "id": n.id, "message": n.message, "type": n.type,
        "is_read": 1 if n.is_read else 0,
        "user_id": n.user_id, "team_id": n.team_id,
        "created_at": n.created_at.isoformat(),
    }


@router.get("", response_model=List[NotifOut])
async def list_notifications(
    team_id: str,
    unread_only: bool = False,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    query = select(Notification).where(Notification.team_id == team_id)
    if unread_only:
        query = query.where(Notification.is_read == False)  # noqa: E712
    query = query.order_by(Notification.created_at.desc()).limit(50)
    r = await db.execute(query)
    return [_out(n) for n in r.scalars().all()]


@router.get("/unread-count", response_model=UnreadCountOut)
async def unread_count(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    team_id: Optional[str] = None,
):
    if not team_id:
        return {"count": 0}
    r = await db.execute(
        select(func.count())
        .select_from(Notification)
        .where(
            Notification.team_id == team_id,
            Notification.is_read == False,  # noqa: E712
        )
    )
    return {"count": r.scalar() or 0}


@router.post("", status_code=201, response_model=NotifOut)
async def create_notification(
    team_id: str,
    body: NotifCreate,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    n = Notification(team_id=team_id, **body.model_dump())
    db.add(n)
    await db.commit()
    await db.refresh(n)
    return _out(n)


@router.patch("/{notif_id}/read")
async def mark_read(
    notif_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(Notification).where(Notification.id == notif_id, Notification.team_id == team_id)
    )
    n = r.scalar_one_or_none()
    if not n:
        raise HTTPException(404, "Bildirim bulunamadı")
    n.is_read = True
    await db.commit()
    return {"ok": True}


@router.post("/mark-all-read")
async def mark_all_read(
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(
        update(Notification)
        .where(Notification.team_id == team_id, Notification.is_read == False)  # noqa: E712
        .values(is_read=True)
    )
    await db.commit()
    return {"ok": True}


@router.delete("/{notif_id}", status_code=204)
async def delete_notification(
    notif_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single notification."""
    await db.execute(
        delete(Notification).where(
            Notification.id == notif_id, Notification.team_id == team_id
        )
    )
    await db.commit()


@router.delete("/read/all", status_code=204)
async def delete_read_notifications(
    team_id: str,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Delete all read notifications for the team."""
    await db.execute(
        delete(Notification).where(
            Notification.team_id == team_id, Notification.is_read == True  # noqa: E712
        )
    )
    await db.commit()
