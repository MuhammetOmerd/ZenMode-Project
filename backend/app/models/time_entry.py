"""
TimeEntry model — replaces data_store "time_entries" table
"""
from typing import Optional
from datetime import datetime

from sqlalchemy import String, Text, Float, Boolean, Index, ForeignKey, DateTime
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class TimeEntry(Base, UUIDMixin, TimestampMixin):
    """Time tracking record for a user working on a task."""
    __tablename__ = "time_entries"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=True)
    task_id: Mapped[str] = mapped_column(String(36), nullable=False)  # logical ref, not strict FK
    task_title: Mapped[str] = mapped_column(String(500), default="")

    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    is_running: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    date: Mapped[str] = mapped_column(String(10), nullable=False)  # YYYY-MM-DD

    __table_args__ = (
        Index("ix_time_entries_user_id", "user_id"),
        Index("ix_time_entries_date", "date"),
        Index("ix_time_entries_team_id", "team_id"),
    )
