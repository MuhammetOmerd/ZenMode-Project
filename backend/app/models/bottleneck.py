"""Bottleneck — a blocking issue tracked per team."""
import enum

from sqlalchemy import String, Integer, ForeignKey, Index, Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class BottleneckSeverity(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class Bottleneck(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "bottlenecks"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    severity: Mapped[BottleneckSeverity] = mapped_column(
        SQLEnum(BottleneckSeverity), default=BottleneckSeverity.MEDIUM
    )
    delay_days: Mapped[int] = mapped_column(Integer, default=0)
    assigned_to_label: Mapped[str] = mapped_column(String(200), nullable=True)  # free-form dept/role name

    __table_args__ = (
        Index("ix_bottlenecks_team_id", "team_id"),
    )
