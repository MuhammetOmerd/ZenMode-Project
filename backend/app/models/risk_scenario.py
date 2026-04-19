"""RiskScenario — optimistic/realistic/pessimistic risk projection per team."""
from sqlalchemy import String, JSON, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class RiskScenario(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "risk_scenarios"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    scenario_type: Mapped[str] = mapped_column(String(50), nullable=False)
    data: Mapped[dict] = mapped_column(JSON, nullable=True)

    __table_args__ = (
        UniqueConstraint("team_id", "scenario_type", name="uq_risk_scenarios_team_type"),
        Index("ix_risk_scenarios_team_id", "team_id"),
    )
