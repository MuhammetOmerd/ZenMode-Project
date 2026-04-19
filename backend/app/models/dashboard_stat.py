"""DashboardStat — key/value store for per-team dashboard metrics."""
from sqlalchemy import String, JSON, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class DashboardStat(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "dashboard_stats"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    key: Mapped[str] = mapped_column(String(100), nullable=False)
    value: Mapped[dict] = mapped_column(JSON, nullable=True)

    __table_args__ = (
        UniqueConstraint("team_id", "key", name="uq_dashboard_stats_team_key"),
        Index("ix_dashboard_stats_team_id", "team_id"),
    )
