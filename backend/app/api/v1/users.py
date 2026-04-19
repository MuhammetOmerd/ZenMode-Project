"""
Users API — team member profiles (read-only, scoped by team_id)
Backed by PostgreSQL via SQLAlchemy 2.0 async ORM.
"""
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.team import TeamMember
from app.api.dependencies import require_team_member

router = APIRouter()


# ── Routes ───────────────────────────────────────────────────────

@router.get("", status_code=status.HTTP_200_OK)
async def list_users(
    team_id: str = Query(..., description="Team UUID to scope the member list"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
) -> List[dict]:
    """Return all team members for a given team_id with their user profile data."""
    result = await db.execute(
        select(TeamMember).where(TeamMember.team_id == team_id)
    )
    members = result.scalars().all()

    return [
        {
            "id": m.user.id,
            "name": m.user.full_name,
            "email": m.user.email,
            "role": m.role.value,
            "type": "user",
        }
        for m in members
        if m.user is not None
    ]


@router.get("/{user_id}", status_code=status.HTTP_200_OK)
async def get_user(
    user_id: str,
    team_id: str = Query(..., description="Team UUID to scope the lookup"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Return a single team member by user_id within a team."""
    result = await db.execute(
        select(TeamMember).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
        )
    )
    member = result.scalars().first()

    if not member or member.user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kullanıcı bulunamadı.",
        )

    return {
        "id": member.user.id,
        "name": member.user.full_name,
        "email": member.user.email,
        "role": member.role.value,
        "type": "user",
    }
