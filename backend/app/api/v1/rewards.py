"""
Rewards API Routes - Placeholder for Rewards & Incentives Module
"""
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.schemas.reward import RewardResponse, RewardCreate
from app.models.reward import Reward, BadgeType
from app.api.dependencies import require_team_member
from app.models.team import TeamMember
from pydantic import BaseModel

router = APIRouter()


class LeaderboardEntryOut(BaseModel):
    user_id: str
    full_name: Optional[str] = None
    total_points: int
    total_badges: int


@router.get("", response_model=List[RewardResponse])
async def list_rewards(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
    team_id: Optional[str] = None
):
    """List rewards and badges."""
    query = select(Reward)
    if team_id:
        query = query.where(Reward.team_id == team_id)
        
    result = await db.execute(query)
    rewards = result.scalars().all()
    return rewards


@router.get("/leaderboard", response_model=List[LeaderboardEntryOut])
async def get_leaderboard(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
    period: Optional[str] = "all"
):
    """Get team leaderboard. period: all | monthly | weekly"""
    from datetime import datetime, timedelta, timezone

    query = select(
        Reward.user_id,
        User.full_name,
        func.sum(Reward.points).label("total_points"),
        func.count(Reward.id).label("total_badges")
    ).join(
        User, User.id == Reward.user_id
    ).where(
        Reward.team_id == team_id
    )

    # Apply period filter
    now = datetime.now(timezone.utc)
    if period == "weekly":
        since = now - timedelta(days=7)
        query = query.where(Reward.awarded_at >= since)
    elif period == "monthly":
        since = now - timedelta(days=30)
        query = query.where(Reward.awarded_at >= since)

    query = query.group_by(
        Reward.user_id, User.full_name
    ).order_by(
        desc("total_points")
    )

    result = await db.execute(query)
    leaderboard = result.all()

    return [
        {
            "user_id": row.user_id,
            "full_name": row.full_name,
            "total_points": row.total_points,
            "total_badges": row.total_badges
        } for row in leaderboard
    ]


@router.get("/badges")
async def list_available_badges(
    current_user: Annotated[User, Depends(get_current_user)]
):
    """List all available badge types."""
    badge_descriptions = {
        BadgeType.EMPLOYEE_OF_MONTH: "Ayın elemanı - Üstün başarı",
        BadgeType.TEAM_PLAYER: "Harika bir takım oyuncusu",
        BadgeType.FAST_SOLVER: "Görevleri hızla çözen",
        BadgeType.CONSISTENT_PERFORMER: "İstikrarlı performans sergileyen",
        BadgeType.EARLY_BIRD: "Erkenci kuş - İşe erken başlayan",
        BadgeType.STREAK_MASTER: "Seri ustası - Kesintisiz aktiflik",
        BadgeType.QUALITY_CHAMPION: "Yüksek kaliteli iş teslim eden"
    }
    
    return [
        {
            "type": badge.value,
            "name": badge.name,
            "description": badge_descriptions.get(badge, "Rozet"),
            "base_points": 50 # Default allocation point example
        } for badge in BadgeType
    ]


BADGE_POINTS = {
    "EMPLOYEE_OF_MONTH": 500,
    "TEAM_PLAYER": 300,
    "FAST_SOLVER": 200,
    "CONSISTENT_PERFORMER": 400,
    "EARLY_BIRD": 150,
    "STREAK_MASTER": 350,
    "QUALITY_CHAMPION": 250,
}


@router.post("/award", response_model=RewardResponse, status_code=status.HTTP_201_CREATED)
async def award_badge(
    reward_data: RewardCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Award a badge to a team member. Prevents duplicate badges."""
    existing = await db.execute(
        select(Reward).where(
            Reward.user_id == reward_data.user_id,
            Reward.team_id == reward_data.team_id,
            Reward.badge_type == reward_data.badge_type,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu kullanıcı bu rozeti zaten kazandı."
        )

    points = BADGE_POINTS.get(reward_data.badge_type.upper(), reward_data.points or 50)

    new_reward = Reward(
        user_id=reward_data.user_id,
        team_id=reward_data.team_id,
        badge_type=reward_data.badge_type,
        points=points,
        reason=reward_data.reason,
    )
    db.add(new_reward)
    await db.commit()
    await db.refresh(new_reward)
    return new_reward


@router.get("/my-rewards", response_model=List[RewardResponse])
async def get_my_rewards(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Get current user's rewards and badges."""
    query = select(Reward).where(Reward.user_id == current_user.id)
    result = await db.execute(query)
    my_rewards = result.scalars().all()
    
    return my_rewards
