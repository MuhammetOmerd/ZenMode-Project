"""
Reward Model - For rewards and incentives module
"""
from sqlalchemy import String, ForeignKey, Enum as SQLEnum, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column
import enum

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class BadgeType(str, enum.Enum):
    """Badge types for gamification."""
    EMPLOYEE_OF_MONTH = "employee_of_month"
    TEAM_PLAYER = "team_player"
    FAST_SOLVER = "fast_solver"
    CONSISTENT_PERFORMER = "consistent_performer"
    EARLY_BIRD = "early_bird"
    STREAK_MASTER = "streak_master"
    QUALITY_CHAMPION = "quality_champion"


class Reward(Base, UUIDMixin, TimestampMixin):
    """Reward model for gamification."""
    
    __tablename__ = "rewards"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    
    badge_type: Mapped[BadgeType] = mapped_column(SQLEnum(BadgeType), nullable=False)
    points: Mapped[int] = mapped_column(Integer, default=0)
    reason: Mapped[str] = mapped_column(Text, nullable=True)
