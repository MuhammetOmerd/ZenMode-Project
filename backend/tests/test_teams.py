"""Tests for team management endpoints.

Key bugs fixed vs the original haiku version:
  - Every test that creates a Team directly MUST also insert a TeamMember row for
    the owner; otherwise `crud_team.get_user_role_in_team` returns None and every
    privileged endpoint returns 403 instead of the expected success.
  - Shared fixtures eliminate the ~15-line per-test user/team/member boilerplate.
"""
from __future__ import annotations

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token
from app.models.team import Team, TeamMember, TeamRole
from app.models.user import User


# ── Shared fixtures ───────────────────────────────────────────────────────────


@pytest_asyncio.fixture
async def owner(async_session: AsyncSession) -> User:
    """The user who creates and owns the test team."""
    user = User(
        email="owner@teams.test",
        full_name="Team Owner",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()
    return user


@pytest_asyncio.fixture
async def outsider(async_session: AsyncSession) -> User:
    """An active user who has NO membership in the test team."""
    user = User(
        email="outsider@teams.test",
        full_name="Outsider",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()
    return user


@pytest_asyncio.fixture
async def team(async_session: AsyncSession, owner: User) -> Team:
    """A team owned by `owner`, with `owner` already in TeamMember as OWNER.

    Bug note: building Team without its TeamMember row breaks every endpoint
    that calls `crud_team.get_user_role_in_team`, which queries TeamMember — not
    Team.owner_id.  The fixture always seeds both rows to avoid silent 403s.
    """
    t = Team(
        name="Engineering",
        description="Core product team",
        industry="Software",
        owner_id=owner.id,
    )
    async_session.add(t)
    await async_session.commit()

    async_session.add(TeamMember(team_id=t.id, user_id=owner.id, role=TeamRole.OWNER))
    await async_session.commit()
    return t


@pytest_asyncio.fixture
async def member_user(async_session: AsyncSession, team: Team) -> User:
    """A regular MEMBER of `team`."""
    user = User(
        email="member@teams.test",
        full_name="Regular Member",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()
    async_session.add(TeamMember(team_id=team.id, user_id=user.id, role=TeamRole.MEMBER))
    await async_session.commit()
    return user


@pytest_asyncio.fixture
async def admin_user(async_session: AsyncSession, team: Team) -> User:
    """An ADMIN member of `team`."""
    user = User(
        email="admin@teams.test",
        full_name="Team Admin",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()
    async_session.add(TeamMember(team_id=team.id, user_id=user.id, role=TeamRole.ADMIN))
    await async_session.commit()
    return user


@pytest.fixture
def owner_headers(owner: User) -> dict:
    token = create_access_token(data={"sub": owner.id})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def member_headers(member_user: User) -> dict:
    token = create_access_token(data={"sub": member_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(admin_user: User) -> dict:
    token = create_access_token(data={"sub": admin_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def outsider_headers(outsider: User) -> dict:
    token = create_access_token(data={"sub": outsider.id})
    return {"Authorization": f"Bearer {token}"}


# ── CREATE team ───────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_create_team_success(client: AsyncClient, owner: User, owner_headers: dict):
    """POST /teams creates a team and returns the full TeamResponse."""
    response = await client.post(
        "/api/teams",
        headers=owner_headers,
        json={
            "name": "Product Team",
            "description": "Builds the product",
            "industry": "Software",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "Product Team"
    assert data["description"] == "Builds the product"
    assert data["industry"] == "Software"
    assert data["owner_id"] == owner.id
    assert "id" in data
    assert "created_at" in data


@pytest.mark.asyncio
async def test_create_team_requires_auth(client: AsyncClient):
    """Unauthenticated request returns 401."""
    response = await client.post("/api/teams", json={"name": "Ghost"})
    assert response.status_code == 401


# ── LIST teams ────────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_list_teams_empty_for_new_user(
    client: AsyncClient, outsider: User, outsider_headers: dict
):
    """A user with no team memberships gets an empty list."""
    response = await client.get("/api/teams", headers=outsider_headers)
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_teams_shows_owned_team(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Owner sees their team in the list."""
    response = await client.get("/api/teams", headers=owner_headers)
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["name"] == "Engineering"


@pytest.mark.asyncio
async def test_list_teams_includes_member_teams(
    client: AsyncClient, team: Team, member_user: User, member_headers: dict
):
    """Members also see the team they belong to."""
    response = await client.get("/api/teams", headers=member_headers)
    assert response.status_code == 200
    names = [t["name"] for t in response.json()]
    assert "Engineering" in names


# ── GET team ──────────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_get_team_returns_member_list(
    client: AsyncClient, team: Team, member_user: User, owner_headers: dict
):
    """GET /{team_id} returns full detail including members list."""
    response = await client.get(f"/api/teams/{team.id}", headers=owner_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == team.id
    assert data["name"] == "Engineering"
    assert data["member_count"] >= 1
    assert isinstance(data["members"], list)
    member_emails = [m["email"] for m in data["members"]]
    assert "owner@teams.test" in member_emails


@pytest.mark.asyncio
async def test_get_team_non_member_forbidden(
    client: AsyncClient, team: Team, outsider_headers: dict
):
    """Non-members receive 403, not 404 (team existence is not disclosed)."""
    response = await client.get(f"/api/teams/{team.id}", headers=outsider_headers)
    assert response.status_code == 403
    assert "erişim yetkiniz yok" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_team_nonexistent_is_403(client: AsyncClient, owner_headers: dict):
    """A completely unknown team ID also returns 403 (not in the user's teams)."""
    response = await client.get(
        "/api/teams/00000000-0000-0000-0000-000000000000", headers=owner_headers
    )
    assert response.status_code == 403


# ── UPDATE team ───────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_update_team_owner_can_update(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """PATCH /{team_id} succeeds for the team owner."""
    response = await client.patch(
        f"/api/teams/{team.id}",
        headers=owner_headers,
        json={"name": "Renamed Team", "description": "Updated", "industry": "Fintech"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Renamed Team"
    assert data["description"] == "Updated"
    assert data["industry"] == "Fintech"


@pytest.mark.asyncio
async def test_update_team_admin_can_update(
    client: AsyncClient, team: Team, admin_headers: dict
):
    """PATCH /{team_id} also succeeds for an ADMIN member."""
    response = await client.patch(
        f"/api/teams/{team.id}",
        headers=admin_headers,
        json={"name": "Admin Renamed"},
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Admin Renamed"


@pytest.mark.asyncio
async def test_update_team_member_forbidden(
    client: AsyncClient, team: Team, member_headers: dict
):
    """Regular MEMBER cannot update team details."""
    response = await client.patch(
        f"/api/teams/{team.id}",
        headers=member_headers,
        json={"name": "Hacked"},
    )
    assert response.status_code == 403
    assert "yetkiniz yok" in response.json()["detail"]


@pytest.mark.asyncio
async def test_update_team_outsider_forbidden(
    client: AsyncClient, team: Team, outsider_headers: dict
):
    """Non-member cannot update team details."""
    response = await client.patch(
        f"/api/teams/{team.id}",
        headers=outsider_headers,
        json={"name": "Hacked"},
    )
    assert response.status_code == 403


# ── DELETE team ───────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_delete_team_owner_can_delete(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """DELETE /{team_id} succeeds and returns 204 for the owner."""
    response = await client.delete(f"/api/teams/{team.id}", headers=owner_headers)
    assert response.status_code == 204


@pytest.mark.asyncio
async def test_delete_team_admin_forbidden(
    client: AsyncClient, team: Team, admin_headers: dict
):
    """ADMIN cannot delete the team — only the OWNER can."""
    response = await client.delete(f"/api/teams/{team.id}", headers=admin_headers)
    assert response.status_code == 403
    assert "sahibi" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_team_member_forbidden(
    client: AsyncClient, team: Team, member_headers: dict
):
    """Regular MEMBER cannot delete the team."""
    response = await client.delete(f"/api/teams/{team.id}", headers=member_headers)
    assert response.status_code == 403


# ── MEMBER management ─────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_list_members_shows_all(
    client: AsyncClient,
    team: Team,
    member_user: User,
    admin_user: User,
    owner_headers: dict,
):
    """GET /{team_id}/members returns all current members."""
    response = await client.get(f"/api/teams/{team.id}/members", headers=owner_headers)
    assert response.status_code == 200
    data = response.json()
    emails = [m["email"] for m in data]
    assert "owner@teams.test" in emails
    assert "member@teams.test" in emails
    assert "admin@teams.test" in emails


@pytest.mark.asyncio
async def test_list_members_non_member_forbidden(
    client: AsyncClient, team: Team, outsider_headers: dict
):
    """Non-member cannot list team members."""
    response = await client.get(f"/api/teams/{team.id}/members", headers=outsider_headers)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_add_member_owner_can_add(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    outsider: User,
    owner_headers: dict,
):
    """Owner can add a new user to the team by email."""
    response = await client.post(
        f"/api/teams/{team.id}/members",
        headers=owner_headers,
        json={"email": outsider.email, "role": "member"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == outsider.email
    assert data["role"] == "member"
    assert data["full_name"] == outsider.full_name


@pytest.mark.asyncio
async def test_add_member_admin_can_add(
    client: AsyncClient,
    team: Team,
    outsider: User,
    admin_headers: dict,
):
    """ADMIN can also add members."""
    response = await client.post(
        f"/api/teams/{team.id}/members",
        headers=admin_headers,
        json={"email": outsider.email, "role": "member"},
    )
    assert response.status_code == 201
    assert response.json()["email"] == outsider.email


@pytest.mark.asyncio
async def test_add_member_duplicate_returns_409(
    client: AsyncClient,
    team: Team,
    member_user: User,
    owner_headers: dict,
):
    """Adding an already-member user returns 409 Conflict."""
    response = await client.post(
        f"/api/teams/{team.id}/members",
        headers=owner_headers,
        json={"email": member_user.email, "role": "member"},
    )
    assert response.status_code == 409
    assert "zaten takım üyesi" in response.json()["detail"]


@pytest.mark.asyncio
async def test_add_member_unknown_email_returns_404(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Adding a user who doesn't exist in the system returns 404."""
    response = await client.post(
        f"/api/teams/{team.id}/members",
        headers=owner_headers,
        json={"email": "ghost@nowhere.test", "role": "member"},
    )
    assert response.status_code == 404
    assert "kayıtlı kullanıcı bulunamadı" in response.json()["detail"]


@pytest.mark.asyncio
async def test_add_member_cannot_add_owner_role(
    client: AsyncClient, team: Team, outsider: User, owner_headers: dict
):
    """Assigning role='owner' is forbidden — a team can have only one owner."""
    response = await client.post(
        f"/api/teams/{team.id}/members",
        headers=owner_headers,
        json={"email": outsider.email, "role": "owner"},
    )
    assert response.status_code == 400
    assert "sahibi olabilir" in response.json()["detail"]


@pytest.mark.asyncio
async def test_add_member_regular_member_forbidden(
    client: AsyncClient, team: Team, outsider: User, member_headers: dict
):
    """Regular MEMBER cannot add new members — only OWNER and ADMIN can."""
    response = await client.post(
        f"/api/teams/{team.id}/members",
        headers=member_headers,
        json={"email": outsider.email, "role": "member"},
    )
    assert response.status_code == 403
    assert "yetkiniz yok" in response.json()["detail"]


# ── REMOVE member ─────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_remove_member_owner_can_remove(
    client: AsyncClient,
    team: Team,
    member_user: User,
    owner_headers: dict,
):
    """Owner can remove a regular member."""
    response = await client.delete(
        f"/api/teams/{team.id}/members/{member_user.id}",
        headers=owner_headers,
    )
    assert response.status_code == 204


@pytest.mark.asyncio
async def test_remove_member_cannot_remove_owner(
    client: AsyncClient, team: Team, owner: User, owner_headers: dict
):
    """Team owner cannot remove themselves (ownership protection)."""
    response = await client.delete(
        f"/api/teams/{team.id}/members/{owner.id}",
        headers=owner_headers,
    )
    assert response.status_code == 400
    assert "sahibi çıkarılamaz" in response.json()["detail"]


@pytest.mark.asyncio
async def test_remove_member_regular_member_forbidden(
    client: AsyncClient,
    team: Team,
    admin_user: User,
    member_headers: dict,
):
    """Regular MEMBER cannot remove other members."""
    response = await client.delete(
        f"/api/teams/{team.id}/members/{admin_user.id}",
        headers=member_headers,
    )
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_remove_nonexistent_member_returns_404(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Removing a user who is not in the team returns 404."""
    response = await client.delete(
        f"/api/teams/{team.id}/members/00000000-0000-0000-0000-000000000000",
        headers=owner_headers,
    )
    assert response.status_code == 404


# ── CHANGE member role ────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_change_role_owner_can_promote_to_admin(
    client: AsyncClient,
    team: Team,
    member_user: User,
    owner_headers: dict,
):
    """Owner can promote a MEMBER to ADMIN."""
    response = await client.patch(
        f"/api/teams/{team.id}/members/{member_user.id}/role",
        headers=owner_headers,
        json={"role": "admin"},
    )
    assert response.status_code == 200
    assert response.json()["role"] == "admin"


@pytest.mark.asyncio
async def test_change_role_owner_can_demote_admin(
    client: AsyncClient,
    team: Team,
    admin_user: User,
    owner_headers: dict,
):
    """Owner can demote an ADMIN back to MEMBER."""
    response = await client.patch(
        f"/api/teams/{team.id}/members/{admin_user.id}/role",
        headers=owner_headers,
        json={"role": "member"},
    )
    assert response.status_code == 200
    assert response.json()["role"] == "member"


@pytest.mark.asyncio
async def test_change_role_cannot_assign_owner(
    client: AsyncClient,
    team: Team,
    member_user: User,
    owner_headers: dict,
):
    """Ownership cannot be transferred via this endpoint."""
    response = await client.patch(
        f"/api/teams/{team.id}/members/{member_user.id}/role",
        headers=owner_headers,
        json={"role": "owner"},
    )
    assert response.status_code == 400
    assert "transfer edilemez" in response.json()["detail"]


@pytest.mark.asyncio
async def test_change_role_admin_forbidden(
    client: AsyncClient,
    team: Team,
    member_user: User,
    admin_headers: dict,
):
    """ADMIN cannot change roles — only the OWNER can."""
    response = await client.patch(
        f"/api/teams/{team.id}/members/{member_user.id}/role",
        headers=admin_headers,
        json={"role": "admin"},
    )
    assert response.status_code == 403
    assert "sadece takım sahibinde" in response.json()["detail"]


# ── NON-MEMBERS ───────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_non_members_excludes_current_members(
    client: AsyncClient,
    team: Team,
    member_user: User,
    outsider: User,
    owner_headers: dict,
):
    """GET /{team_id}/non-members returns only users NOT in the team."""
    response = await client.get(
        f"/api/teams/{team.id}/non-members", headers=owner_headers
    )
    assert response.status_code == 200
    data = response.json()
    emails = [u["email"] for u in data]

    assert outsider.email in emails            # not a member → should appear
    assert "owner@teams.test" not in emails    # owner → must not appear
    assert member_user.email not in emails     # member → must not appear


@pytest.mark.asyncio
async def test_non_members_member_role_forbidden(
    client: AsyncClient, team: Team, member_headers: dict
):
    """Regular MEMBER cannot access the non-members list."""
    response = await client.get(
        f"/api/teams/{team.id}/non-members", headers=member_headers
    )
    assert response.status_code == 403
