"""add soft delete (deleted_at) to tasks

Revision ID: c2d3e4f5a6b1
Revises: b1c2d3e4f5a6
Create Date: 2026-04-14

Adds `deleted_at` (TIMESTAMP WITH TIME ZONE, nullable) to the `tasks` table
so that delete operations become soft deletes — the row is hidden from all
queries via `WHERE deleted_at IS NULL` rather than being physically removed.

This enables audit trails and accidental-delete recovery without a separate
archive table.
"""
from typing import Union

import sqlalchemy as sa
from alembic import op

revision: str = 'c2d3e4f5a6b1'
down_revision: Union[str, None] = 'b1c2d3e4f5a6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'tasks',
        sa.Column(
            'deleted_at',
            sa.DateTime(timezone=True),
            nullable=True,
            default=None,
        ),
    )
    # Partial index: only indexes non-deleted rows, keeping it small and fast.
    # Most queries filter deleted_at IS NULL, so this index is hit constantly.
    op.create_index(
        'ix_tasks_deleted_at_null',
        'tasks',
        ['deleted_at'],
        postgresql_where=sa.text('deleted_at IS NULL'),
    )


def downgrade() -> None:
    op.drop_index('ix_tasks_deleted_at_null', table_name='tasks')
    op.drop_column('tasks', 'deleted_at')
