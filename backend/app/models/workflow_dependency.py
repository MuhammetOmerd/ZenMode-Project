"""WorkflowDependency — directed edge between two WorkflowNodes."""
from sqlalchemy import ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class WorkflowDependency(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workflow_dependencies"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    source_id: Mapped[str] = mapped_column(ForeignKey("workflow_nodes.id"), nullable=False)
    target_id: Mapped[str] = mapped_column(ForeignKey("workflow_nodes.id"), nullable=False)

    __table_args__ = (
        UniqueConstraint("source_id", "target_id", name="uq_workflow_dependencies_edge"),
        Index("ix_workflow_dependencies_team_id", "team_id"),
    )
