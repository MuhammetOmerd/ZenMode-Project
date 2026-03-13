"""
Team Schemas
"""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime


class TeamBase(BaseModel):
    """Base team schema."""
    name: str = Field(..., min_length=1, max_length=255, description="Takım adı")
    description: Optional[str] = Field(None, max_length=1000, description="Takım açıklaması")
    industry: Optional[str] = Field(None, max_length=255, description="Sektör bilgisi")


class TeamCreate(TeamBase):
    """Schema for creating a team."""
    pass


class TeamUpdate(BaseModel):
    """Schema for updating a team. All fields are optional."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=1000)
    industry: Optional[str] = Field(None, max_length=255)


class TeamResponse(TeamBase):
    """Schema for team response."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_id: str
    created_at: datetime
    updated_at: datetime


class TeamDetailResponse(TeamResponse):
    """Detailed team response with member count and member list."""
    member_count: int = 0
    members: List["TeamMemberResponse"] = []


class TeamMemberResponse(BaseModel):
    """Schema for team member response."""
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    team_id: str
    role: str
    created_at: datetime
    # Populated from the User relationship
    full_name: Optional[str] = None
    email: Optional[str] = None


class AddMemberRequest(BaseModel):
    """Schema for adding a member to a team."""
    email: str = Field(..., description="Eklenecek kullanıcının email adresi")
    role: str = Field(default="member", description="Rol: owner, admin, member")


class UpdateMemberRoleRequest(BaseModel):
    """Schema for updating a member's role."""
    role: str = Field(..., description="Yeni rol: admin veya member")


# Rebuild forward references
TeamDetailResponse.model_rebuild()
