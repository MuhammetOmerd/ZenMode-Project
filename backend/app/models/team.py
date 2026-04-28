"""
Team Model
"""
from sqlalchemy import String, ForeignKey, Enum as SQLEnum, JSON, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin, SoftDeleteMixin


class TeamRole(str, enum.Enum):
    """Team member roles."""
    OWNER = "owner"
    ADMIN = "admin"
    MEMBER = "member"


class Team(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    """Team model."""
    
    __tablename__ = "teams"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(String(1000), nullable=True)
    industry: Mapped[str] = mapped_column(String(255), nullable=True)
    onboarding_answers: Mapped[dict] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="active", server_default="active")
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    
    # Relationships
    owner = relationship("User", foreign_keys=[owner_id], lazy="selectin")
    members = relationship("TeamMember", back_populates="team", lazy="selectin", cascade="all, delete-orphan")


class TeamMember(Base, UUIDMixin, TimestampMixin):
    """Team membership model."""
    
    __tablename__ = "team_members"
    __table_args__ = (
        UniqueConstraint("user_id", "team_id", name="uq_user_team"),
    )

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    role: Mapped[TeamRole] = mapped_column(SQLEnum(TeamRole, values_callable=lambda x: [e.value for e in x]), default=TeamRole.MEMBER)
    
    # Leader notes about this member
    notes: Mapped[dict] = mapped_column(JSON, nullable=True)

    # Relationships
    user = relationship("User", back_populates="team_memberships", lazy="selectin")
    team = relationship("Team", back_populates="members")
