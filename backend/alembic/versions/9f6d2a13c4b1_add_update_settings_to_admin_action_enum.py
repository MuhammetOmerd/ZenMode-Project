"""add UPDATE_SETTINGS to admin_action_enum

Revision ID: 9f6d2a13c4b1
Revises: 38220bb80019
Create Date: 2026-05-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "9f6d2a13c4b1"
down_revision: Union[str, None] = "38220bb80019"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # PostgreSQL enum values are append-only; IF NOT EXISTS keeps this idempotent.
    op.execute("ALTER TYPE admin_action_enum ADD VALUE IF NOT EXISTS 'UPDATE_SETTINGS'")


def downgrade() -> None:
    # PostgreSQL does not support dropping enum values safely in-place.
    # Intentionally left as a no-op.
    pass
