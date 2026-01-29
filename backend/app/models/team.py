"""
Team Model
"""
from sqlalchemy import String, ForeignKey, Enum as SQLEnum, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class TeamRole(str, enum.Enum):
    """Team member roles."""
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"


class Team(Base, UUIDMixin, TimestampMixin):
    """Team model."""
    
    __tablename__ = "teams"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(String(1000), nullable=True)
    industry: Mapped[str] = mapped_column(String(255), nullable=True)
    onboarding_answers: Mapped[dict] = mapped_column(JSON, nullable=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    
    # Relationships will be added as modules are developed
    # members = relationship("TeamMember", back_populates="team")
    # tasks = relationship("Task", back_populates="team")


class TeamMember(Base, UUIDMixin, TimestampMixin):
    """Team membership model."""
    
    __tablename__ = "team_members"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    role: Mapped[TeamRole] = mapped_column(SQLEnum(TeamRole), default=TeamRole.MEMBER)
