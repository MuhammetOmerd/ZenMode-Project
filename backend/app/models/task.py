"""
Task Model - For task assignment module
"""
from sqlalchemy import String, ForeignKey, Enum as SQLEnum, JSON, Integer, Float, Text, DateTime, Index
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
import enum

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin, SoftDeleteMixin


class TaskStatus(str, enum.Enum):
    """Task status options."""
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    IN_REVIEW = "in_review"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class TaskPriority(str, enum.Enum):
    """Task priority levels."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class Task(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    """Task model for task assignment module."""
    
    __tablename__ = "tasks"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    assignee_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    
    status: Mapped[TaskStatus] = mapped_column(
        SQLEnum(TaskStatus, values_callable=lambda x: [e.value for e in x], create_type=False),
        default=TaskStatus.TODO,
    )
    priority: Mapped[TaskPriority] = mapped_column(
        SQLEnum(TaskPriority, values_callable=lambda x: [e.value for e in x], create_type=False),
        default=TaskPriority.MEDIUM,
    )
    
    difficulty_level: Mapped[int] = mapped_column(Integer, default=5)  # 1-10
    skill_match_score: Mapped[float] = mapped_column(Float, nullable=True)
    
    ai_recommendations: Mapped[dict] = mapped_column(JSON, nullable=True)
    
    due_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)

    # Kanban board fields
    # ondelete="SET NULL": when a column is deleted, tasks in that column stay
    # in the DB with column_id=NULL rather than being orphaned or cascade-deleted.
    column_id: Mapped[str] = mapped_column(
        ForeignKey("columns.id", use_alter=True, name="fk_tasks_column_id", ondelete="SET NULL"),
        nullable=True
    )
    points: Mapped[int] = mapped_column(Integer, default=0)
    tags: Mapped[list] = mapped_column(JSON, default=list)
    progress: Mapped[int] = mapped_column(Integer, nullable=True)
    assignee_avatar: Mapped[str] = mapped_column(String(500), nullable=True)

    __table_args__ = (
        Index("ix_tasks_team_id", "team_id"),
    )
