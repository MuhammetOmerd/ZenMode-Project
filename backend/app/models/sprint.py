"""
Sprint & Backlog Item models — replaces data_store JSON tables
"""
from sqlalchemy import String, Text, Integer, JSON, Index, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Sprint(Base, UUIDMixin, TimestampMixin):
    """Agile sprint."""
    __tablename__ = "sprints"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    goal: Mapped[str] = mapped_column(Text, nullable=True)
    start_date: Mapped[str] = mapped_column(String(20), nullable=False)
    end_date: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="planning")  # planning|active|completed

    __table_args__ = (Index("ix_sprints_team_id", "team_id"),)


class SprintBacklogItem(Base, UUIDMixin, TimestampMixin):
    """Backlog / Kanban card belonging to a sprint."""
    __tablename__ = "sprint_backlog_items"

    sprint_id: Mapped[str] = mapped_column(
        ForeignKey("sprints.id", ondelete="SET NULL"), nullable=True
    )
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), nullable=True)
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    story_points: Mapped[int] = mapped_column(Integer, nullable=True)
    priority: Mapped[str] = mapped_column(String(20), default="medium")
    assignee_id: Mapped[str] = mapped_column(String(36), nullable=True)
    labels: Mapped[list] = mapped_column(JSON, default=list)
    column: Mapped[str] = mapped_column(String(30), default="backlog")  # backlog|todo|in_progress|in_review|done

    __table_args__ = (
        Index("ix_sprint_backlog_items_sprint_id", "sprint_id"),
        Index("ix_sprint_backlog_items_team_id", "team_id"),
    )
