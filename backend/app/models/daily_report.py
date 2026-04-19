"""
Daily Report Model - For end-of-day evaluation module
"""
from sqlalchemy import String, ForeignKey, JSON, Float, Text, Date, DateTime, Index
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

    __table_args__ = (
        Index("ix_daily_reports_user_id", "user_id"),
        Index("ix_daily_reports_team_id", "team_id"),
        # Composite index: team + date is the most common filter (list team's day)
        Index("ix_daily_reports_team_date", "team_id", "report_date"),
    )
