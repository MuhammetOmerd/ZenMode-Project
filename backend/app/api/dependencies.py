# backend/app/api/dependencies.py
"""Shared FastAPI dependencies for access control and common guards."""
from fastapi import Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.team import TeamMember, Team


async def require_team_member(
    request: Request,
    team_id: str = Query(..., description="The ID of the team"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TeamMember:
    """Verify the calling user is a member of team_id and the team is accessible."""
    result = await db.execute(
        select(TeamMember).options(joinedload(TeamMember.team)).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == current_user.id,
        )
    )
    member = result.scalar_one_or_none()
    
    if member is None:
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")
        
    team = member.team
    if team.status == "deleted":
        raise HTTPException(status_code=403, detail="Bu takım silinmiş ve erişime kapatılmıştır")
        
    if team.status == "frozen" and request.method != "GET":
        raise HTTPException(status_code=403, detail="Bu takım dondurulmuştur, sadece okuma yapılabilir. İşlem reddedildi.")
        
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
