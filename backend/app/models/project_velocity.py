"""ProjectVelocity — sprint velocity data point per team."""
from sqlalchemy import String, Integer, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ProjectVelocity(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "project_velocity"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    period: Mapped[str] = mapped_column(String(50), nullable=False)
    value: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (
        UniqueConstraint("team_id", "period", name="uq_project_velocity_team_period"),
        Index("ix_project_velocity_team_id", "team_id"),
    )
