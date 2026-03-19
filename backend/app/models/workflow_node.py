"""WorkflowNode — represents a phase/node in a team's workflow map."""
import enum

from sqlalchemy import String, Integer, Float, ForeignKey, Index, Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class WorkflowNodeStatus(str, enum.Enum):
    ON_TRACK = "on_track"
    AT_RISK = "at_risk"
    BLOCKED = "blocked"
    COMPLETED = "completed"


class WorkflowNode(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workflow_nodes"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    department_name: Mapped[str] = mapped_column(String(200), nullable=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[WorkflowNodeStatus] = mapped_column(
        SQLEnum(WorkflowNodeStatus), default=WorkflowNodeStatus.ON_TRACK
    )
    x: Mapped[float] = mapped_column(Float, default=0.0)
    y: Mapped[float] = mapped_column(Float, default=0.0)

    __table_args__ = (
        Index("ix_workflow_nodes_team_id", "team_id"),
    )
