"""Attachment model for task file uploads."""
from sqlalchemy import String, ForeignKey, Integer, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Attachment(Base, UUIDMixin, TimestampMixin):
    """File attachment on a task."""

    __tablename__ = "attachments"

    task_id: Mapped[str] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    filename: Mapped[str] = mapped_column(String(500), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=True)
    content_type: Mapped[str] = mapped_column(String(200), nullable=True)
    file_path: Mapped[str] = mapped_column(String(1000), nullable=True)

    __table_args__ = (
        Index("ix_attachments_task_id", "task_id"),
    )
