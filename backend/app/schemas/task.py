"""
Task Schemas
"""
from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime


class TaskBase(BaseModel):
    """Base task schema."""
    title: str
    description: Optional[str] = None
    priority: str = "medium"
    difficulty_level: int = 5
    due_date: Optional[datetime] = None


class TaskCreate(TaskBase):
    """Schema for creating a task."""
    team_id: str
    assignee_id: Optional[str] = None


class TaskResponse(TaskBase):
    """Schema for task response."""
    id: str
    team_id: str
    assignee_id: Optional[str]
    created_by_id: str
    status: str
    skill_match_score: Optional[float]
    ai_recommendations: Optional[Dict[str, Any]]
    created_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True


class TaskUpdate(BaseModel):
    """Schema for updating a task."""
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assignee_id: Optional[str] = None
    difficulty_level: Optional[int] = None
    due_date: Optional[datetime] = None
