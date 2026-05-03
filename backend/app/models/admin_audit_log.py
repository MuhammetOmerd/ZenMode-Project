from typing import Optional
import enum
from sqlalchemy import String, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDMixin, TimestampMixin

class AdminActionEnum(str, enum.Enum):
    SUSPEND_USER = "admin_user_suspended"
    ACTIVATE_USER = "admin_user_activated"
    GRANT_SUPERUSER = "admin_superuser_granted"
    REVOKE_SUPERUSER = "admin_superuser_revoked"
    DELETE_TEAM = "admin_team_deleted"
    RESTORE_TEAM = "admin_team_restored"
    FREEZE_TEAM = "admin_team_frozen"
    UNFREEZE_TEAM = "admin_team_unfrozen"
    UPDATE_SETTINGS = "admin_settings_updated"
    FORCE_2FA = "admin_force_2fa_updated"
    FORCE_PASSWORD_RESET = "admin_force_password_reset"
    REVOKE_SESSIONS = "admin_sessions_revoked"
    SCHEDULE_ANNOUNCEMENT = "admin_announcement_scheduled"

class AdminAuditLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "admin_audit_logs"

    admin_user_id: Mapped[str] = mapped_column(String, index=True, nullable=False)
    action: Mapped[AdminActionEnum] = mapped_column(SQLEnum(AdminActionEnum, name="admin_action_enum"), index=True, nullable=False)
    target_type: Mapped[str] = mapped_column(String, index=True, nullable=False)
    target_id: Mapped[str] = mapped_column(String, index=True, nullable=False)
    detail: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
