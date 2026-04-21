"""
Team CRUD operations
"""
from typing import List, Optional

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.team import Team, TeamMember, TeamRole
from app.models.user import User
from app.schemas.team import TeamCreate, TeamUpdate


async def get_user_teams(db: AsyncSession, user_id: str) -> List[Team]:
    """Get all teams where the user is a member.

    Uses selectinload to eagerly fetch Team.members in a single IN-query,
    preventing N+1 queries when callers access len(t.members).
    """
    result = await db.execute(
        select(Team)
        .join(TeamMember, TeamMember.team_id == Team.id)
        .where(TeamMember.user_id == user_id)
        .where(Team.status != "deleted")
        .options(selectinload(Team.members))
        .order_by(Team.created_at.desc())
    )
    return list(result.scalars().all())


async def create_team(db: AsyncSession, team_in: TeamCreate, owner_id: str) -> Team:
    """Create a new team and add the owner as a member."""
    team = Team(
        name=team_in.name,
        description=team_in.description,
        industry=team_in.industry,
        owner_id=owner_id,
    )
    db.add(team)
    await db.flush()

    # Add owner as a member with OWNER role
    member = TeamMember(
        user_id=owner_id,
        team_id=team.id,
        role=TeamRole.OWNER,
    )
    db.add(member)
    await db.commit()
    await db.refresh(team)
    return team


async def get_team(db: AsyncSession, team_id: str) -> Optional[Team]:
    """Get a team by ID."""
    result = await db.execute(
        select(Team).where(Team.id == team_id)
    )
    return result.scalar_one_or_none()


async def update_team(db: AsyncSession, db_team: Team, team_in: TeamUpdate) -> Team:
    """Update a team."""
    update_data = team_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_team, field, value)
    db.add(db_team)
    await db.commit()
    await db.refresh(db_team)
    return db_team


async def delete_team(db: AsyncSession, team_id: str) -> None:
    """Delete a team and all its members."""
    await db.execute(delete(TeamMember).where(TeamMember.team_id == team_id))
    await db.execute(delete(Team).where(Team.id == team_id))
    await db.commit()


async def get_team_members(db: AsyncSession, team_id: str) -> List[TeamMember]:
    """Get all members of a team with user details."""
    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id)
        .order_by(TeamMember.created_at)
    )
    return list(result.scalars().all())


async def get_user_role_in_team(db: AsyncSession, user_id: str, team_id: str) -> Optional[TeamRole]:
    """Get a user's role in a team, or None if not a member."""
    result = await db.execute(
        select(TeamMember.role)
        .where(TeamMember.user_id == user_id, TeamMember.team_id == team_id)
    )
    role = result.scalar_one_or_none()
    return role


async def add_member(db: AsyncSession, team_id: str, user_id: str, role: TeamRole) -> TeamMember:
    """Add a member to a team."""
    member = TeamMember(
        user_id=user_id,
        team_id=team_id,
        role=role,
    )
    db.add(member)
    await db.commit()
    await db.refresh(member, attribute_names=["user"])
    return member


async def remove_member(db: AsyncSession, team_id: str, user_id: str) -> None:
    """Remove a member from a team."""
    await db.execute(
        delete(TeamMember)
        .where(TeamMember.team_id == team_id, TeamMember.user_id == user_id)
    )
    await db.commit()


async def update_member_role(
    db: AsyncSession, team_id: str, user_id: str, new_role: TeamRole
) -> Optional[TeamMember]:
    """Update a member's role."""
    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id, TeamMember.user_id == user_id)
    )
    member = result.scalar_one_or_none()
    if not member:
        return None
    member.role = new_role
    db.add(member)
    await db.commit()
    await db.refresh(member)
    return member


async def get_user_by_email(db: AsyncSession, email: str) -> Optional[User]:
    """Get a user by email address."""
    result = await db.execute(
        select(User).where(User.email == email)
    )
    return result.scalar_one_or_none()
