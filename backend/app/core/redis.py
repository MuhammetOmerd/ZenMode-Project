"""
Redis client configuration
"""
import redis.asyncio as redis
from app.config import settings


async def get_redis():
    """Get Redis connection."""
    client = redis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
    try:
        yield client
    finally:
        await client.close()
