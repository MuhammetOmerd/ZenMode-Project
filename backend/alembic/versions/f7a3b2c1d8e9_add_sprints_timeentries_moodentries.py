"""Add sprints, sprint_backlog_items, time_entries, mood_entries tables

Revision ID: f7a3b2c1d8e9
Revises: d94f284fcf84
Create Date: 2026-03-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision: str = 'f7a3b2c1d8e9'
down_revision: Union[str, None] = 'd94f284fcf84'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── sprints ──────────────────────────────────────────────────────
    op.create_table(
        'sprints',
        sa.Column('id', UUID(as_uuid=False), primary_key=True),
        sa.Column('team_id', UUID(as_uuid=False), sa.ForeignKey('teams.id', ondelete='CASCADE'), nullable=True),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('goal', sa.Text, nullable=True),
        sa.Column('start_date', sa.String(20), nullable=False),
        sa.Column('end_date', sa.String(20), nullable=False),
        sa.Column('status', sa.String(20), server_default='planning', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_sprints_team_id', 'sprints', ['team_id'])

    # ── sprint_backlog_items ──────────────────────────────────────────
    op.create_table(
        'sprint_backlog_items',
        sa.Column('id', UUID(as_uuid=False), primary_key=True),
        sa.Column('sprint_id', UUID(as_uuid=False), sa.ForeignKey('sprints.id', ondelete='SET NULL'), nullable=True),
        sa.Column('team_id', UUID(as_uuid=False), sa.ForeignKey('teams.id', ondelete='CASCADE'), nullable=True),
        sa.Column('title', sa.String(500), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('story_points', sa.Integer, nullable=True),
        sa.Column('priority', sa.String(20), server_default='medium', nullable=False),
        sa.Column('assignee_id', sa.String(36), nullable=True),
        sa.Column('labels', sa.JSON, nullable=True),
        sa.Column('column', sa.String(30), server_default='backlog', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_sprint_backlog_items_sprint_id', 'sprint_backlog_items', ['sprint_id'])
    op.create_index('ix_sprint_backlog_items_team_id', 'sprint_backlog_items', ['team_id'])

    # ── time_entries ──────────────────────────────────────────────────
    op.create_table(
        'time_entries',
        sa.Column('id', UUID(as_uuid=False), primary_key=True),
        sa.Column('user_id', UUID(as_uuid=False), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('team_id', UUID(as_uuid=False), sa.ForeignKey('teams.id', ondelete='CASCADE'), nullable=True),
        sa.Column('task_id', sa.String(36), nullable=False),
        sa.Column('task_title', sa.String(500), server_default='', nullable=False),
        sa.Column('start_time', sa.DateTime(timezone=True), nullable=True),
        sa.Column('end_time', sa.DateTime(timezone=True), nullable=True),
        sa.Column('duration_minutes', sa.Float, server_default='0', nullable=False),
        sa.Column('is_running', sa.Boolean, server_default='false', nullable=False),
        sa.Column('notes', sa.Text, server_default='', nullable=False),
        sa.Column('date', sa.String(10), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_time_entries_user_id', 'time_entries', ['user_id'])
    op.create_index('ix_time_entries_date', 'time_entries', ['date'])
    op.create_index('ix_time_entries_team_id', 'time_entries', ['team_id'])

    # ── mood_entries ──────────────────────────────────────────────────
    op.create_table(
        'mood_entries',
        sa.Column('id', UUID(as_uuid=False), primary_key=True),
        sa.Column('user_id', UUID(as_uuid=False), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('team_id', UUID(as_uuid=False), sa.ForeignKey('teams.id', ondelete='CASCADE'), nullable=True),
        sa.Column('score', sa.Integer, nullable=False),
        sa.Column('note', sa.Text, nullable=True),
        sa.Column('energy_level', sa.Integer, server_default='3', nullable=False),
        sa.Column('stress_level', sa.Integer, server_default='3', nullable=False),
        sa.Column('date', sa.String(10), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_mood_entries_user_id', 'mood_entries', ['user_id'])
    op.create_index('ix_mood_entries_team_id', 'mood_entries', ['team_id'])
    op.create_index('ix_mood_entries_date', 'mood_entries', ['date'])


def downgrade() -> None:
    op.drop_table('mood_entries')
    op.drop_table('time_entries')
    op.drop_table('sprint_backlog_items')
    op.drop_table('sprints')
