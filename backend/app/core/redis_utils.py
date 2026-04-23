"""
Redis Utility functions for caching and background tasks.
"""
from fastapi import BackgroundTasks
import redis.asyncio as aioredis
from app.config import settings

async def _invalidate_admin_stats_cache():
    """Background task to invalidate the admin stats cache."""
    try:
        redis_client = aioredis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
        await redis_client.delete("admin:stats:summary:v2")
        await redis_client.aclose()
    except Exception as e:
        print(f"Failed to invalidate admin stats cache: {e}")

def invalidate_admin_stats_cache(background_tasks: BackgroundTasks):
    """Adds the cache invalidation task to FastAPI BackgroundTasks."""
    background_tasks.add_task(_invalidate_admin_stats_cache)
