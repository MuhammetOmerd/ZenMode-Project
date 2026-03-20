"""Skill Model for Skill Tree / Competency Matrix"""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Skill(Base, UUIDMixin, TimestampMixin):
    """A skill entry for a user within a team."""
    __tablename__ = "skills"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[str] = mapped_column(String(255), nullable=False)
    skill_name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="general", nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    xp: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    xp_to_next: Mapped[int] = mapped_column(Integer, default=100, nullable=False)

    __table_args__ = (
        Index("ix_skills_team_id", "team_id"),
        Index("ix_skills_user_id", "user_id"),
    )
