"""
Teams API Routes - Placeholder
"""
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.schemas.team import TeamCreate, TeamResponse

router = APIRouter()


@router.get("/", response_model=List[TeamResponse])
async def list_teams(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """List all teams for current user."""
    # TODO: Implement - Modül geliştirmesinde doldurulacak
    return []


@router.post("/", response_model=TeamResponse, status_code=status.HTTP_201_CREATED)
async def create_team(
    team_data: TeamCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Create a new team."""
    # TODO: Implement - Modül geliştirmesinde doldurulacak
    raise HTTPException(status_code=501, detail="Not implemented yet")


@router.get("/{team_id}", response_model=TeamResponse)
async def get_team(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Get team details."""
    # TODO: Implement
    raise HTTPException(status_code=501, detail="Not implemented yet")
