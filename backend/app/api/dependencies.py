# backend/app/api/dependencies.py
"""Shared FastAPI dependencies for access control and common guards."""
from fastapi import Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.team import TeamMember


async def require_team_member(
    team_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TeamMember:
    """Verify the calling user is a member of team_id.

    Returns the TeamMember row so callers can inspect .role if needed.
    Raises 403 if the user has no membership record.

    Using 403 here (not 404) is intentional: the team itself exists (the
    caller supplied the ID), so we're communicating access denial, not
    a missing resource.
    """
    result = await db.execute(
        select(TeamMember).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == current_user.id,
        )
    )
    member = result.scalar_one_or_none()
    if member is None:
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")
    return member


async def require_superuser(
    current_user: User = Depends(get_current_user),
) -> User:
    """Verify the calling user is a superuser.

    Returns the User object if they are a superuser.
    Raises 403 Forbidden if they are not.
    """
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=403,
            detail="Bu işlem için admin yetkisi gereklidir"
        )
    return current_user
