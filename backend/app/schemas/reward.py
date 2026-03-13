"""
Reward Schemas
"""
from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class RewardBase(BaseModel):
    """Base reward schema."""
    badge_type: str
    points: int = 0
    reason: Optional[str] = None


class RewardCreate(RewardBase):
    """Schema for creating a reward."""
    user_id: str
    team_id: str


class RewardResponse(RewardBase):
    """Schema for reward response."""
    id: str
    user_id: str
    team_id: str
    created_at: datetime

    class Config:
        from_attributes = True
