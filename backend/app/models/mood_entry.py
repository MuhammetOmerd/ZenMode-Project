"""
MoodEntry model — replaces data_store "mood_entries" table
"""
from sqlalchemy import String, Text, Integer, Index, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class MoodEntry(Base, UUIDMixin, TimestampMixin):
    """Daily mood / wellbeing check-in from a user."""
    __tablename__ = "mood_entries"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=True)
    score: Mapped[int] = mapped_column(Integer, nullable=False)       # 1–5
    note: Mapped[str] = mapped_column(Text, nullable=True)
    energy_level: Mapped[int] = mapped_column(Integer, default=3)     # 1–5
    stress_level: Mapped[int] = mapped_column(Integer, default=3)     # 1–5
    date: Mapped[str] = mapped_column(String(10), nullable=False)     # YYYY-MM-DD (one per user per day)

    __table_args__ = (
        Index("ix_mood_entries_user_id", "user_id"),
        Index("ix_mood_entries_team_id", "team_id"),
        Index("ix_mood_entries_date", "date"),
    )
