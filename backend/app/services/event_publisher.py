"""
Event Publisher — broadcasts real-time events via Redis pub/sub.

All mutating API endpoints call `publish_event()` after committing to the DB.
The WebSocket endpoint subscribes to the same Redis channels and forwards
messages to connected clients.
"""
import json
import logging
from datetime import datetime, timezone

import redis.asyncio as aioredis

from app.config import settings

_logger = logging.getLogger(__name__)

# Singleton Redis client for publishing (no subscriber, publish-only)
_publish_client: aioredis.Redis | None = None


async def get_publish_client() -> aioredis.Redis:
    """Return a shared Redis client used only for publishing."""
    global _publish_client
    if _publish_client is None:
        _publish_client = aioredis.from_url(
            settings.REDIS_URL, encoding="utf-8", decode_responses=True
        )
    return _publish_client


async def publish_event(
    team_id: str,
    event_type: str,
    payload: dict,
    user_id: str = "",
) -> None:
    """
    Publish a typed event to the team's Redis channel.

    Never raises — a pub/sub failure must not break the HTTP response.

    Channel name: ``zenmode:team:{team_id}``

    Event shape::

        {
            "type":      "task.moved",
            "payload":   { ... },
            "user_id":   "uuid",
            "team_id":   "uuid",
            "timestamp": "2025-01-01T12:00:00+00:00"
        }
    """
    try:
        client = await get_publish_client()
        message = json.dumps(
            {
                "type": event_type,
                "payload": payload,
                "user_id": user_id,
                "team_id": team_id,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )
        await client.publish(f"zenmode:team:{team_id}", message)
    except Exception as exc:
        # Real-time delivery is best-effort — never breaks the HTTP response.
        # Log at WARNING so Redis outages are visible in production logs.
        _logger.warning(
            "publish_event failed for team=%s event=%s: %s",
            team_id, event_type, exc,
        )
