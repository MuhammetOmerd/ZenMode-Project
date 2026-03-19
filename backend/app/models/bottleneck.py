"""Bottleneck — a blocking issue tracked per team."""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Bottleneck(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "bottlenecks"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    severity: Mapped[str] = mapped_column(String(50), default="medium")
    delay_days: Mapped[int] = mapped_column(Integer, default=0)
    assigned_to: Mapped[str] = mapped_column(String(200), nullable=True)

    __table_args__ = (
        Index("ix_bottlenecks_team_id", "team_id"),
    )
