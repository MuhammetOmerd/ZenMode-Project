"""
Team Service (Business Logic)
This file is prepared for migrating business logic out of API endpoints and CRUD modules.
"""

from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.team import Team, TeamMember, TeamRole
from app.schemas.team import TeamCreate, TeamUpdate
import app.crud.team as crud_team

class TeamService:
    """
    Business logic layer for Team operations.
    """
    
    @staticmethod
    async def create_team(db: AsyncSession, team_in: TeamCreate, owner_id: str) -> Team:
        """Create a new team via proxy to crud."""
        return await crud_team.create_team(db, team_in, owner_id)

    @staticmethod
    async def get_team(db: AsyncSession, team_id: str) -> Optional[Team]:
        """Fetch a team by ID."""
        return await crud_team.get_team(db, team_id)

    @staticmethod
    async def get_user_teams(db: AsyncSession, user_id: str) -> List[Team]:
        """Fetch all teams for a user."""
        return await crud_team.get_user_teams(db, user_id)

    @staticmethod
    async def update_team(db: AsyncSession, team_id: str, team_in: TeamUpdate) -> Optional[Team]:
        """Update team attributes."""
        db_team = await crud_team.get_team(db, team_id)
        if not db_team:
            return None
        return await crud_team.update_team(db, db_team, team_in)

    @staticmethod
    async def delete_team(db: AsyncSession, team_id: str) -> None:
        """Delete a team."""
        await crud_team.delete_team(db, team_id)

team_service = TeamService()
