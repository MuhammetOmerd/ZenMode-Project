"""
Daily Report Model - For end-of-day evaluation module
"""
from sqlalchemy import String, ForeignKey, JSON, Float, Text, Date, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from datetime import date, datetime

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class DailyReport(Base, UUIDMixin, TimestampMixin):
    """Daily report model for end-of-day evaluation."""
    
    __tablename__ = "daily_reports"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    
    report_date: Mapped[date] = mapped_column(Date, nullable=False)
    
    # What the user reported
    tasks_completed: Mapped[dict] = mapped_column(JSON, nullable=True)  # List of task IDs and descriptions
    summary: Mapped[str] = mapped_column(Text, nullable=True)
    
    # AI analysis
    ai_score: Mapped[float] = mapped_column(Float, nullable=True)  # 0-100
    ai_feedback: Mapped[dict] = mapped_column(JSON, nullable=True)
    missing_details: Mapped[dict] = mapped_column(JSON, nullable=True)  # What AI found lacking
    
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
