"""
Daily Log Model - For end-of-day evaluation module entry logs
"""
from sqlalchemy import String, ForeignKey, Integer, DateTime, Date
from sqlalchemy.orm import Mapped, mapped_column
from datetime import date, datetime

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class DailyLog(Base, UUIDMixin, TimestampMixin):
    """Daily log model for entries in the end-of-day evaluation module."""
    
    __tablename__ = "daily_logs"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    project: Mapped[str] = mapped_column(String(100), nullable=True)
    
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    
    # 'completed', 'in-progress', 'pending'
    status: Mapped[str] = mapped_column(String(50), nullable=False, default="pending")
    
    # 'work', 'meeting', 'break'  (Frontend'deki type alanı)
    log_type: Mapped[str] = mapped_column(String(50), nullable=False, default="work")
    
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
