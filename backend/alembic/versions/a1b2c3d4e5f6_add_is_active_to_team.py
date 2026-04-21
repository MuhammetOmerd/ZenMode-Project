"""Add is_active to team

Revision ID: a1b2c3d4e5f6
Revises: f7a3b2c1d8e9
Create Date: 2026-04-21 20:50:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'a1b2c3d4e5f6'
down_revision = '43895e83b7a0'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.add_column('teams', sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False))

def downgrade() -> None:
    op.drop_column('teams', 'is_active')
