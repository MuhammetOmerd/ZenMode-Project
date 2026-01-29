"""
Team Schemas
"""
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class TeamBase(BaseModel):
    """Base team schema."""
    name: str
    description: Optional[str] = None
    industry: Optional[str] = None


class TeamCreate(TeamBase):
    """Schema for creating a team."""
    pass


class TeamResponse(TeamBase):
    """Schema for team response."""
    id: str
    owner_id: str
    created_at: datetime

    class Config:
        from_attributes = True


class TeamMemberResponse(BaseModel):
    """Schema for team member response."""
    id: str
    user_id: str
    team_id: str
    role: str
    
    class Config:
        from_attributes = True
