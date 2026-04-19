"""Department Model for Health Matrix"""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Department(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "departments"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    score: Mapped[int] = mapped_column(Integer, default=0)
    bar_color: Mapped[str] = mapped_column(String(100), default="bg-zinc-900")
    position: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (
        Index("ix_departments_team_id", "team_id"),
    )
