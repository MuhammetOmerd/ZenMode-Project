from pydantic import BaseModel, ConfigDict
from typing import List, Optional
from datetime import datetime


class AdminTeamOwner(BaseModel):
    id: str
    full_name: str
    email: str

    model_config = ConfigDict(from_attributes=True)


class AdminTeamListItem(BaseModel):
    id: str
    name: str
    owner: AdminTeamOwner
    member_count: int
    task_count: int
    created_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class AdminTeamListResponse(BaseModel):
    items: List[AdminTeamListItem]
    total: int
    page: int
    size: int


class AdminTeamMemberInfo(BaseModel):
    id: str
    user_id: str
    full_name: str
    email: str
    role: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminTeamColumnStat(BaseModel):
    id: str
    title: str
    task_count: int

    model_config = ConfigDict(from_attributes=True)


class AdminTeamDetailResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    industry: Optional[str]
    owner: AdminTeamOwner
    member_count: int
    task_count: int
    created_at: datetime
    updated_at: Optional[datetime]
    recent_activity_count: int
    is_active: bool
    members: List[AdminTeamMemberInfo]
    columns_stats: List[AdminTeamColumnStat]
    activity_distribution: List[dict] = []

    model_config = ConfigDict(from_attributes=True)


class AdminTeamStatusUpdate(BaseModel):
    is_active: bool
