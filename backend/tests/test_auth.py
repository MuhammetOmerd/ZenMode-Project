"""Tests for authentication endpoints."""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.core.security import create_access_token


@pytest.mark.asyncio
async def test_register_success(client: AsyncClient):
    """Successful user registration."""
    response = await client.post(
        "/api/auth/register",
        json={
            "email": "newuser@example.com",
            "full_name": "New User",
            "password": "securepassword123"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "newuser@example.com"
    assert data["full_name"] == "New User"
    assert "id" in data
    assert "hashed_password" not in data


@pytest.mark.asyncio
async def test_register_duplicate_email(client: AsyncClient, async_session: AsyncSession):
    """Registration fails if email already exists."""
    # Create existing user
    user = User(
        email="existing@example.com",
        full_name="Existing User",
        hashed_password="hashed",
        is_active=True
    )
    async_session.add(user)
    await async_session.commit()

    # Try to register with same email
    response = await client.post(
        "/api/auth/register",
        json={
            "email": "existing@example.com",
            "full_name": "Another User",
            "password": "somepassword"
        }
    )
    assert response.status_code == 400
    assert "Email already registered" in response.json()["detail"]


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, async_session: AsyncSession):
    """Successful login returns access token."""
    from app.core.security import get_password_hash

    # Create user
    user = User(
        email="login@example.com",
        full_name="Login User",
        hashed_password=get_password_hash("correctpassword"),
        is_active=True
    )
    async_session.add(user)
    await async_session.commit()

    # Login
    response = await client.post(
        "/api/auth/login",
        data={
            "username": "login@example.com",
            "password": "correctpassword"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_invalid_credentials(client: AsyncClient, async_session: AsyncSession):
    """Login fails with invalid credentials."""
    from app.core.security import get_password_hash

    # Create user
    user = User(
        email="login2@example.com",
        full_name="Login User",
        hashed_password=get_password_hash("correctpassword"),
        is_active=True
    )
    async_session.add(user)
    await async_session.commit()

    # Try wrong password
    response = await client.post(
        "/api/auth/login",
        data={
            "username": "login2@example.com",
            "password": "wrongpassword"
        }
    )
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_me_authenticated(client: AsyncClient, async_session: AsyncSession):
    """Get current user info when authenticated."""
    # Create user
    user = User(
        email="me@example.com",
        full_name="Me User",
        hashed_password="hashed",
        is_active=True
    )
    async_session.add(user)
    await async_session.commit()

    # Create token
    token = create_access_token(data={"sub": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    # Get user info
    response = await client.get("/api/auth/me", headers=headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "me@example.com"
    assert data["full_name"] == "Me User"


@pytest.mark.asyncio
async def test_get_me_unauthorized(client: AsyncClient):
    """Get current user fails without token."""
    response = await client.get("/api/auth/me")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me_invalid_token(client: AsyncClient):
    """Get current user fails with invalid token."""
    headers = {"Authorization": "Bearer invalid.token.here"}
    response = await client.get("/api/auth/me", headers=headers)
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_update_profile_success(client: AsyncClient, async_session: AsyncSession):
    """Successfully update user profile."""
    # Create user
    user = User(
        email="profile@example.com",
        full_name="Original Name",
        hashed_password="hashed",
        is_active=True,
        preferences=None
    )
    async_session.add(user)
    await async_session.commit()

    # Create token
    token = create_access_token(data={"sub": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    # Update profile
    response = await client.put(
        "/api/auth/me/profile",
        headers=headers,
        json={
            "full_name": "Updated Name",
            "preferences": {"theme": "dark"}
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["full_name"] == "Updated Name"
    assert data["preferences"]["theme"] == "dark"


@pytest.mark.asyncio
async def test_update_profile_partial(client: AsyncClient, async_session: AsyncSession):
    """Update only specific profile fields."""
    # Create user
    user = User(
        email="profile2@example.com",
        full_name="Original Name",
        hashed_password="hashed",
        is_active=True
    )
    async_session.add(user)
    await async_session.commit()

    # Create token
    token = create_access_token(data={"sub": user.id})
    headers = {"Authorization": f"Bearer {token}"}

    # Update only full_name
    response = await client.put(
        "/api/auth/me/profile",
        headers=headers,
        json={"full_name": "New Name"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["full_name"] == "New Name"
    assert data["email"] == "profile2@example.com"  # Unchanged
