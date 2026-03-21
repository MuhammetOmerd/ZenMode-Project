"""Tests for GET /dashboard/my-day endpoint."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_my_day_requires_auth(client: AsyncClient):
    """Endpoint must return 401 when no token provided."""
    response = await client.get("/api/v1/dashboard/my-day?team_id=test-team")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_my_day_returns_shape(client: AsyncClient, async_session):
    """Endpoint returns correct shape when authenticated."""
    from app.models.user import User
    from app.core.security import create_access_token
    import uuid

    user = User(
        id=str(uuid.uuid4()),
        email="test@example.com",
        full_name="Test User",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()

    token = create_access_token(data={"sub": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    response = await client.get(
        "/api/v1/dashboard/my-day?team_id=some-team-id",
        headers=headers,
    )
    assert response.status_code == 200
    data = response.json()

    assert "tasks" in data
    assert "mood" in data
    assert "time" in data
    assert "xp" in data
    assert "sprint" in data
    assert "mine" in data["tasks"]
    assert "total" in data["tasks"]
    assert "completed" in data["tasks"]
    assert "today" in data["mood"]
    assert "today_emoji" in data["mood"]
    assert "week" in data["mood"]
    assert len(data["mood"]["week"]) == 7
    assert "today_minutes" in data["time"]
    assert "active_entry" in data["time"]
    assert "total_points" in data["xp"]
    assert "level" in data["xp"]
    assert "today_points" in data["xp"]
    assert "next_level_points" in data["xp"]
    assert "badges_count" in data["xp"]
