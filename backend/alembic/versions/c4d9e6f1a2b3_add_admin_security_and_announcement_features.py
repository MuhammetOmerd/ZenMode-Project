"""add admin security and announcement features

Revision ID: c4d9e6f1a2b3
Revises: 2bc7dceb8f64
Create Date: 2026-05-03 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


# revision identifiers, used by Alembic.
revision: str = "c4d9e6f1a2b3"
down_revision: Union[str, None] = "2bc7dceb8f64"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("force_password_reset", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("users", sa.Column("two_factor_required", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("users", sa.Column("session_version", sa.Integer(), nullable=False, server_default=sa.text("1")))

    op.create_table(
        "announcement_schedules",
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("target_type", sa.String(length=32), nullable=False),
        sa.Column("target_team_id", UUID(as_uuid=False), nullable=True),
        sa.Column("scheduled_for", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="scheduled"),
        sa.Column("created_by_admin_id", UUID(as_uuid=False), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", UUID(as_uuid=False), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["created_by_admin_id"], ["users.id"], ),
        sa.ForeignKeyConstraint(["target_team_id"], ["teams.id"], ),
        sa.PrimaryKeyConstraint("id")
    )
    op.create_index(op.f("ix_announcement_schedules_created_by_admin_id"), "announcement_schedules", ["created_by_admin_id"], unique=False)
    op.create_index(op.f("ix_announcement_schedules_scheduled_for"), "announcement_schedules", ["scheduled_for"], unique=False)

    op.execute("ALTER TYPE admin_action_enum ADD VALUE IF NOT EXISTS 'FORCE_2FA'")
    op.execute("ALTER TYPE admin_action_enum ADD VALUE IF NOT EXISTS 'FORCE_PASSWORD_RESET'")
    op.execute("ALTER TYPE admin_action_enum ADD VALUE IF NOT EXISTS 'REVOKE_SESSIONS'")
    op.execute("ALTER TYPE admin_action_enum ADD VALUE IF NOT EXISTS 'SCHEDULE_ANNOUNCEMENT'")


def downgrade() -> None:
    op.drop_index(op.f("ix_announcement_schedules_scheduled_for"), table_name="announcement_schedules")
    op.drop_index(op.f("ix_announcement_schedules_created_by_admin_id"), table_name="announcement_schedules")
    op.drop_table("announcement_schedules")
    op.drop_column("users", "session_version")
    op.drop_column("users", "two_factor_required")
    op.drop_column("users", "force_password_reset")
