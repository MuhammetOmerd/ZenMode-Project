"""
WebSocket endpoint — real-time collaboration.

Clients connect to:  ws://backend:8000/api/ws/{team_id}?token=<jwt>

Flow:
  1. Client connects with JWT token in query string
  2. Server authenticates user from token
  3. Connection is added to the team's room (in-memory ConnectionManager)
  4. A Redis subscriber task is started for the team (one per team, shared)
  5. Every event published to Redis zenmode:team:{team_id} is forwarded to
     all WebSocket clients in that room
  6. On disconnect, presence is updated and broadcast
"""
import asyncio
import contextlib
import json
from datetime import datetime, timezone
from typing import Dict, Optional

import redis.asyncio as aioredis
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.config import settings
from app.core.database import async_session_maker
from app.core.security import decode_access_token
from app.models.user import User

router = APIRouter()


# ---------------------------------------------------------------------------
# Connection Manager
# ---------------------------------------------------------------------------

# Maximum concurrent WebSocket connections allowed per team room.
# Prevents memory exhaustion from reconnect-storms or abnormally large teams.
MAX_CONNECTIONS_PER_TEAM = 50

# Hard cap across all teams (guards against total FD / memory exhaustion).
MAX_CONNECTIONS_GLOBAL = 500


class ConnectionManager:
    """In-memory registry of active WebSocket connections, keyed by team."""

    def __init__(self) -> None:
        # {team_id: {user_id: [WebSocket, ...]}}
        self._rooms: Dict[str, Dict[str, list]] = {}
        # {team_id: {user_id: display_name}}
        self._names: Dict[str, Dict[str, str]] = {}
        # {team_id: {user_id: current_page}}
        self._pages: Dict[str, Dict[str, str]] = {}

    # -- Connection lifecycle ------------------------------------------------

    def total_connections(self) -> int:
        """Count of all open sockets across every team."""
        return sum(
            len(sockets)
            for user_map in self._rooms.values()
            for sockets in user_map.values()
        )

    def team_connections(self, team_id: str) -> int:
        """Count of open sockets in a specific team's room."""
        return sum(len(s) for s in self._rooms.get(team_id, {}).values())

    async def connect(
        self,
        ws: WebSocket,
        team_id: str,
        user_id: str,
        user_name: str,
    ) -> bool:
        """
        Accept the WebSocket and register it.

        Returns True on success, False if a capacity limit was hit
        (caller should close the socket with code 4008).
        """
        if self.total_connections() >= MAX_CONNECTIONS_GLOBAL:
            return False
        if self.team_connections(team_id) >= MAX_CONNECTIONS_PER_TEAM:
            return False
        await ws.accept()
        self._rooms.setdefault(team_id, {}).setdefault(user_id, []).append(ws)
        self._names.setdefault(team_id, {})[user_id] = user_name
        self._pages.setdefault(team_id, {}).setdefault(user_id, "")
        return True

    def disconnect(self, ws: WebSocket, team_id: str, user_id: str) -> None:
        try:
            sockets = self._rooms[team_id][user_id]
            sockets.remove(ws)
            if not sockets:
                del self._rooms[team_id][user_id]
                self._names.get(team_id, {}).pop(user_id, None)
                self._pages.get(team_id, {}).pop(user_id, None)
        except (KeyError, ValueError):
            pass

    def set_page(self, team_id: str, user_id: str, page: str) -> None:
        self._pages.setdefault(team_id, {})[user_id] = page

    # -- Queries -------------------------------------------------------------

    def is_empty(self, team_id: str) -> bool:
        return not bool(self._rooms.get(team_id))

    def online_users(self, team_id: str) -> list:
        pages = self._pages.get(team_id, {})
        return [
            {"user_id": uid, "name": name, "page": pages.get(uid, "")}
            for uid, name in self._names.get(team_id, {}).items()
        ]

    # -- Broadcasting --------------------------------------------------------

    async def broadcast(
        self,
        team_id: str,
        message: str,
        exclude_user_id: str | None = None,
    ) -> None:
        """Send *message* to every socket in *team_id*'s room."""
        dead: list[tuple] = []
        for uid, sockets in list(self._rooms.get(team_id, {}).items()):
            if exclude_user_id and uid == exclude_user_id:
                continue
            for ws in list(sockets):
                try:
                    await ws.send_text(message)
                except Exception:
                    dead.append((team_id, uid, ws))
        for tid, uid, ws in dead:
            self.disconnect(ws, tid, uid)


manager = ConnectionManager()


# ---------------------------------------------------------------------------
# Redis listener (one asyncio.Task per team)
# ---------------------------------------------------------------------------

# {team_id: asyncio.Task}
_listener_tasks: Dict[str, asyncio.Task] = {}


async def _redis_listener(team_id: str) -> None:
    """Subscribe to a team's Redis channel and relay messages to WS clients."""
    client = aioredis.from_url(
        settings.REDIS_URL, encoding="utf-8", decode_responses=True
    )
    pubsub = client.pubsub()
    await pubsub.subscribe(f"zenmode:team:{team_id}")
    await pubsub.subscribe("zenmode:system:broadcast")
    try:
        async for message in pubsub.listen():
            # Stop if nobody is listening anymore
            if manager.is_empty(team_id):
                break
            if message["type"] == "message":
                await manager.broadcast(team_id, message["data"])
    except asyncio.CancelledError:
        pass
    finally:
        with contextlib.suppress(Exception):
            await pubsub.unsubscribe(f"zenmode:team:{team_id}")
            await pubsub.unsubscribe("zenmode:system:broadcast")
            await pubsub.aclose()
            await client.aclose()
        _listener_tasks.pop(team_id, None)


def _ensure_listener(team_id: str) -> None:
    """Start the Redis listener task for *team_id* if it isn't running."""
    task = _listener_tasks.get(team_id)
    if task is None or task.done():
        _listener_tasks[team_id] = asyncio.create_task(_redis_listener(team_id))


# ---------------------------------------------------------------------------
# Auth helper
# ---------------------------------------------------------------------------

async def _user_from_token(token: str) -> User | None:
    payload = decode_access_token(token)
    if not payload:
        return None
    user_id = payload.get("sub")
    if not user_id:
        return None
    async with async_session_maker() as db:
        result = await db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()


async def _user_from_ticket(ticket: str) -> User | None:
    """Redeem a single-use ws_ticket from Redis → User.

    The ticket is deleted immediately after first use so it cannot be reused.
    Returns None if the ticket is expired, unknown, or the user no longer exists.
    """
    client = aioredis.from_url(
        settings.REDIS_URL, encoding="utf-8", decode_responses=True
    )
    try:
        key = f"ws_ticket:{ticket}"
        # GETDEL: atomic fetch + delete — prevents race-condition reuse
        user_id = await client.getdel(key)
    finally:
        await client.aclose()

    if not user_id:
        return None
    async with async_session_maker() as db:
        result = await db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_presence_msg(team_id: str, actor_id: str) -> str:
    return json.dumps(
        {
            "type": "presence.update",
            "payload": {"online_users": manager.online_users(team_id)},
            "user_id": actor_id,
            "team_id": team_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


# ---------------------------------------------------------------------------
# WebSocket endpoint
# ---------------------------------------------------------------------------

@router.websocket("/{team_id}")
async def ws_endpoint(
    websocket: WebSocket,
    team_id: str,
    ticket: Optional[str] = Query(None, description="Short-lived WS ticket from /api/auth/ws-ticket"),
    token: Optional[str] = Query(None, description="JWT access token (legacy, prefer ticket)"),
) -> None:
    """
    Establish a real-time WebSocket connection for *team_id*.

    Preferred auth: pass a short-lived ``ticket`` obtained from
    POST /api/auth/ws-ticket. The ticket is single-use and expires in 30 s,
    so it is never visible in server logs or browser history after the handshake.

    Legacy auth: pass the JWT directly as ``token`` (still supported for
    backwards compatibility but exposes the long-lived token in the URL).
    """
    user: User | None = None
    if ticket:
        user = await _user_from_ticket(ticket)
    elif token:
        user = await _user_from_token(token)

    if not user:
        await websocket.close(code=4001)
        return

    connected = await manager.connect(websocket, team_id, user.id, user.full_name)
    if not connected:
        # 4008: capacity limit exceeded — client should show "room full" message
        await websocket.close(code=4008)
        return

    _ensure_listener(team_id)

    # Increment global active WS connections counter in Redis
    try:
        redis_client = aioredis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
        await redis_client.incr("zenmode:ws:active_connections")
        await redis_client.incr(f"zenmode:ws:active_connections:team:{team_id}")
        await redis_client.aclose()
    except Exception as e:
        print(f"Redis incr error: {e}")

    # Announce arrival
    await manager.broadcast(team_id, _make_presence_msg(team_id, user.id))

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = msg.get("type")

            # Heartbeat — reply directly to sender, no broadcast
            if msg_type == "ping":
                with contextlib.suppress(Exception):
                    await websocket.send_text(json.dumps({"type": "pong"}))

            # Client announces which page they're on
            elif msg_type == "user.page_changed":
                page = msg.get("page", "")
                manager.set_page(team_id, user.id, page)
                # Broadcast updated presence (includes new page) to everyone
                await manager.broadcast(team_id, _make_presence_msg(team_id, user.id))

    except WebSocketDisconnect:
        manager.disconnect(websocket, team_id, user.id)
        # Announce departure to remaining clients
        await manager.broadcast(team_id, _make_presence_msg(team_id, user.id))
    finally:
        # Decrement global active WS connections counter in Redis
        try:
            redis_client = aioredis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)
            await redis_client.decr("zenmode:ws:active_connections")
            await redis_client.decr(f"zenmode:ws:active_connections:team:{team_id}")
            await redis_client.aclose()
        except Exception as e:
            print(f"Redis decr error: {e}")
