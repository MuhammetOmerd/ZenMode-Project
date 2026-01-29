"""
Rewards API Routes - Placeholder for Rewards & Incentives Module
"""
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.schemas.reward import RewardResponse

router = APIRouter()


@router.get("/", response_model=List[RewardResponse])
async def list_rewards(
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: str = None,
    db: AsyncSession = Depends(get_db)
):
    """List rewards and badges."""
    # TODO: Implement - Ödül ve Teşvik Modülü
    return []


@router.get("/leaderboard")
async def get_leaderboard(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Get team leaderboard."""
    # TODO: Implement
    # Haftalık/aylık sıralama
    # Puan bazlı liderlik tablosu
    raise HTTPException(status_code=501, detail="Not implemented yet")


@router.get("/badges")
async def list_available_badges(
    current_user: Annotated[User, Depends(get_current_user)]
):
    """List all available badge types."""
    # TODO: Implement
    # Rozet türleri ve kazanma koşulları
    from app.models.reward import BadgeType
    return [{"type": badge.value, "name": badge.name} for badge in BadgeType]


@router.get("/my-rewards", response_model=List[RewardResponse])
async def get_my_rewards(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Get current user's rewards and badges."""
    # TODO: Implement
    return []
