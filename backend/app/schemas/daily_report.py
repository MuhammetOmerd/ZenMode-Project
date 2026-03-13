"""
Daily Report Schemas
"""
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from datetime import date, datetime


class DailyReportBase(BaseModel):
    """Base daily report schema."""
    report_date: date
    summary: Optional[str] = None
    tasks_completed: Optional[Dict[str, Any]] = None


class DailyReportCreate(DailyReportBase):
    """Schema for creating a daily report."""
    team_id: str


class DailyReportResponse(DailyReportBase):
    """Schema for daily report response."""
    id: str
    user_id: str
    team_id: str
    ai_score: Optional[float]
    ai_feedback: Optional[Dict[str, Any]]
    missing_details: Optional[Dict[str, Any]]
    submitted_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True
