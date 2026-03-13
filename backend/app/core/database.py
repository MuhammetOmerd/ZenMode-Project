"""
Database Stub - In-Memory Mode
No real database connection needed since all routes use MOCK_ in-memory stores.
"""
from typing import AsyncGenerator


class FakeSession:
    """Fake async session - does nothing, just satisfies type hints."""
    async def commit(self): pass
    async def rollback(self): pass
    async def close(self): pass
    async def execute(self, *args, **kwargs): return None
    def add(self, *args): pass


class Base:
    """Base class stub for SQLAlchemy models."""
    pass


async def get_db() -> AsyncGenerator:
    """Stub dependency - returns a fake session."""
    yield FakeSession()
