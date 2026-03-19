"""AiSuggestion — AI-generated recommendation for a team."""
from sqlalchemy import String, Text, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class AiSuggestion(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "ai_suggestions"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    impact: Mapped[str] = mapped_column(String(100), nullable=True)
    recommendation: Mapped[str] = mapped_column(Text, nullable=True)

    __table_args__ = (
        Index("ix_ai_suggestions_team_id", "team_id"),
    )
