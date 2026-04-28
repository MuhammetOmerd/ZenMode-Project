"""Column model — Kanban board columns scoped to a team."""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin, SoftDeleteMixin


class Column(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "columns"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    position: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (
        Index("ix_columns_team_id", "team_id"),
    )
