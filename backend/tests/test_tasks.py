"""Tests for task management endpoints.

Coverage strategy:
  - Shared pytest fixtures eliminate per-test boilerplate (user/team/member setup)
  - Parametrize covers all priority values without duplicating test logic
  - DB state verification confirms soft-delete and move operations persist correctly
  - Cross-team isolation tests ensure tasks never bleed between teams
  - Negative paths (404, 403, invalid column) are explicitly covered
"""
from __future__ import annotations

from datetime import datetime, timezone

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token
from app.models.column import Column
from app.models.task import Task, TaskPriority
from app.models.team import Team, TeamMember, TeamRole
from app.models.user import User


# ── Shared fixtures ───────────────────────────────────────────────────────────


@pytest_asyncio.fixture
async def owner(async_session: AsyncSession) -> User:
    """A standard user who will own the test team."""
    user = User(
        email="owner@tasks.test",
        full_name="Task Owner",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()
    return user


@pytest_asyncio.fixture
async def outsider(async_session: AsyncSession) -> User:
    """A registered user who is NOT a member of the test team."""
    user = User(
        email="outsider@tasks.test",
        full_name="Outsider",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()
    return user


@pytest_asyncio.fixture
async def team(async_session: AsyncSession, owner: User) -> Team:
    """A team owned by `owner`, with `owner` seeded as OWNER member."""
    t = Team(
        name="Engineering",
        description="Core product team",
        industry="Software",
        owner_id=owner.id,
    )
    async_session.add(t)
    await async_session.commit()

    m = TeamMember(team_id=t.id, user_id=owner.id, role=TeamRole.OWNER)
    async_session.add(m)
    await async_session.commit()
    return t


@pytest_asyncio.fixture
async def columns(async_session: AsyncSession, team: Team) -> list[Column]:
    """Seed the standard 4-column kanban board for `team`.

    Returns [todo, in_progress, review, done] in order.
    """
    cols = [
        Column(team_id=team.id, title="Yapılacaklar", position=0),
        Column(team_id=team.id, title="Devam Ediyor",  position=1),
        Column(team_id=team.id, title="İncelemede",    position=2),
        Column(team_id=team.id, title="Tamamlandı",    position=3),
    ]
    for c in cols:
        async_session.add(c)
    await async_session.commit()
    return cols


@pytest.fixture
def owner_headers(owner: User) -> dict:
    """Authorization headers for `owner`."""
    token = create_access_token(data={"sub": owner.id})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def outsider_headers(outsider: User) -> dict:
    """Authorization headers for the non-member `outsider`."""
    token = create_access_token(data={"sub": outsider.id})
    return {"Authorization": f"Bearer {token}"}


# ── Helpers ───────────────────────────────────────────────────────────────────


def _tp(team: Team) -> dict:
    """Build query-params dict containing team_id."""
    return {"team_id": team.id}


# ── CREATE tests ──────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_create_task_minimal(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Creating a task with only title sets all defaults correctly."""
    response = await client.post(
        "/api/tasks",
        headers=owner_headers,
        params=_tp(team),
        json={"title": "Fix CI pipeline"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Fix CI pipeline"
    assert data["team_id"] == team.id
    assert data["priority"] == "medium"   # default
    assert data["points"] == 0            # default
    assert data["tags"] == []             # default
    assert data["column_id"] is None      # no column assigned
    assert "id" in data
    assert "created_at" in data
    assert "updated_at" in data


@pytest.mark.asyncio
async def test_create_task_all_fields(
    client: AsyncClient, team: Team, columns: list[Column], owner_headers: dict
):
    """Creating a task with every field populates all response fields correctly."""
    col = columns[1]  # Devam Ediyor
    response = await client.post(
        "/api/tasks",
        headers=owner_headers,
        params=_tp(team),
        json={
            "title": "Implement OAuth",
            "description": "Add Google & GitHub SSO",
            "column_id": col.id,
            "priority": "urgent",
            "points": 13,
            "tags": ["auth", "backend"],
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Implement OAuth"
    assert data["description"] == "Add Google & GitHub SSO"
    assert data["column_id"] == col.id
    assert data["priority"] == "urgent"
    assert data["points"] == 13
    assert data["tags"] == ["auth", "backend"]


@pytest.mark.asyncio
async def test_create_task_foreign_column_rejected(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Specifying a column that does not belong to this team returns 404."""
    response = await client.post(
        "/api/tasks",
        headers=owner_headers,
        params=_tp(team),
        json={"title": "Bad column task", "column_id": "foreign-column-id"},
    )
    assert response.status_code == 404
    assert "Kolon bulunamadı" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_task_requires_membership(
    client: AsyncClient, team: Team, outsider_headers: dict
):
    """Non-members are rejected with 403 when trying to create tasks."""
    response = await client.post(
        "/api/tasks",
        headers=outsider_headers,
        params=_tp(team),
        json={"title": "Sneaky task"},
    )
    assert response.status_code == 403


# ── LIST tests ────────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_list_tasks_empty_team(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Newly created team has no tasks."""
    response = await client.get("/api/tasks", headers=owner_headers, params=_tp(team))
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_tasks_excludes_soft_deleted(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """Soft-deleted tasks are invisible to the list endpoint."""
    task = Task(team_id=team.id, created_by_id=team.owner_id, title="Ghost task")
    async_session.add(task)
    await async_session.commit()

    # Soft-delete directly in DB
    task.deleted_at = datetime.now(timezone.utc)
    await async_session.commit()

    response = await client.get("/api/tasks", headers=owner_headers, params=_tp(team))
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_tasks_cross_team_isolation(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner: User,
    owner_headers: dict,
):
    """Tasks from a different team must never appear in the list."""
    # Create a second team under the same owner
    team2 = Team(name="Design Team", description="", industry="Design", owner_id=owner.id)
    async_session.add(team2)
    await async_session.commit()
    async_session.add(TeamMember(team_id=team2.id, user_id=owner.id, role=TeamRole.OWNER))
    await async_session.commit()

    t1 = Task(team_id=team.id,  created_by_id=owner.id, title="Team1 task")
    t2 = Task(team_id=team2.id, created_by_id=owner.id, title="Team2 task")
    async_session.add(t1)
    async_session.add(t2)
    await async_session.commit()

    response = await client.get("/api/tasks", headers=owner_headers, params={"team_id": team.id})
    assert response.status_code == 200
    titles = [t["title"] for t in response.json()]
    assert "Team1 task" in titles
    assert "Team2 task" not in titles


@pytest.mark.asyncio
@pytest.mark.parametrize("priority", ["low", "medium", "high", "urgent"])
async def test_list_tasks_filter_by_priority(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
    priority: str,
):
    """Filtering by each valid priority returns only tasks with that priority."""
    priority_map = {
        "low": TaskPriority.LOW,
        "medium": TaskPriority.MEDIUM,
        "high": TaskPriority.HIGH,
        "urgent": TaskPriority.URGENT,
    }
    # Seed one task per priority level
    for p in TaskPriority:
        async_session.add(
            Task(team_id=team.id, created_by_id=team.owner_id, title=f"{p.value} task", priority=p)
        )
    await async_session.commit()

    response = await client.get(
        "/api/tasks",
        headers=owner_headers,
        params={"team_id": team.id, "priority": priority},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert all(t["priority"] == priority for t in data), (
        f"Expected all tasks to have priority='{priority}', got: {[t['priority'] for t in data]}"
    )


@pytest.mark.asyncio
async def test_list_tasks_filter_by_column(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    columns: list[Column],
    owner_headers: dict,
):
    """Column filter returns only tasks assigned to that column."""
    todo, in_progress = columns[0], columns[1]
    async_session.add(Task(team_id=team.id, created_by_id=team.owner_id, title="Todo item",  column_id=todo.id))
    async_session.add(Task(team_id=team.id, created_by_id=team.owner_id, title="WIP item",   column_id=in_progress.id))
    await async_session.commit()

    response = await client.get(
        "/api/tasks",
        headers=owner_headers,
        params={"team_id": team.id, "column_id": todo.id},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["column_id"] == todo.id
    assert data[0]["title"] == "Todo item"


@pytest.mark.asyncio
@pytest.mark.parametrize("search_query", ["database", "DATABASE", "DataBase", "data"])
async def test_list_tasks_search_case_insensitive(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
    search_query: str,
):
    """Title search is case-insensitive (ilike) and supports partial matches."""
    async_session.add(Task(team_id=team.id, created_by_id=team.owner_id, title="Database Migration"))
    async_session.add(Task(team_id=team.id, created_by_id=team.owner_id, title="Write unit tests"))
    await async_session.commit()

    response = await client.get(
        "/api/tasks",
        headers=owner_headers,
        params={"team_id": team.id, "search": search_query},
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1, f"search='{search_query}' should match exactly 1 task, got {len(data)}"
    assert "Database" in data[0]["title"]


@pytest.mark.asyncio
async def test_list_tasks_pagination(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """skip/limit pagination parameters are respected."""
    for i in range(5):
        async_session.add(Task(team_id=team.id, created_by_id=team.owner_id, title=f"Task {i:02d}"))
    await async_session.commit()

    # First page
    r1 = await client.get("/api/tasks", headers=owner_headers, params={"team_id": team.id, "limit": 2})
    assert r1.status_code == 200
    assert len(r1.json()) == 2

    # Second page
    r2 = await client.get("/api/tasks", headers=owner_headers, params={"team_id": team.id, "skip": 2, "limit": 2})
    assert r2.status_code == 200
    assert len(r2.json()) == 2
    # Pages must not overlap
    page1_ids = {t["id"] for t in r1.json()}
    page2_ids = {t["id"] for t in r2.json()}
    assert page1_ids.isdisjoint(page2_ids)

    # Beyond all results
    r3 = await client.get("/api/tasks", headers=owner_headers, params={"team_id": team.id, "skip": 10})
    assert r3.status_code == 200
    assert r3.json() == []


# ── GET single task tests ─────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_get_task_returns_full_details(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """GET /{task_id} returns every field in the TaskOut schema."""
    task = Task(
        team_id=team.id,
        created_by_id=team.owner_id,
        title="Audit logs",
        description="Add structured logging",
        priority=TaskPriority.HIGH,
        points=8,
        tags=["logging", "observability"],
    )
    async_session.add(task)
    await async_session.commit()

    response = await client.get(
        f"/api/tasks/{task.id}",
        headers=owner_headers,
        params=_tp(team),
    )
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == task.id
    assert data["title"] == "Audit logs"
    assert data["description"] == "Add structured logging"
    assert data["priority"] == "high"
    assert data["points"] == 8
    assert set(data["tags"]) == {"logging", "observability"}
    assert data["team_id"] == team.id
    assert "created_at" in data
    assert "updated_at" in data


@pytest.mark.asyncio
async def test_get_task_not_found(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """GET with a UUID that does not exist returns 404 with Turkish error message."""
    response = await client.get(
        "/api/tasks/00000000-0000-0000-0000-000000000000",
        headers=owner_headers,
        params=_tp(team),
    )
    assert response.status_code == 404
    assert "Görev bulunamadı" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_task_cross_team_returns_404(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner: User,
    owner_headers: dict,
):
    """Fetching a real task that belongs to *another* team returns 404 (not 403),
    so callers cannot confirm the task exists in a different team."""
    team2 = Team(name="Other Team", description="", industry="x", owner_id=owner.id)
    async_session.add(team2)
    await async_session.commit()
    async_session.add(TeamMember(team_id=team2.id, user_id=owner.id, role=TeamRole.OWNER))
    await async_session.commit()

    foreign_task = Task(team_id=team2.id, created_by_id=owner.id, title="Secret")
    async_session.add(foreign_task)
    await async_session.commit()

    # Query the real task ID but supply team1's team_id
    response = await client.get(
        f"/api/tasks/{foreign_task.id}",
        headers=owner_headers,
        params={"team_id": team.id},
    )
    assert response.status_code == 404


# ── UPDATE tests ──────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_update_task_partial_preserves_untouched_fields(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """PUT with only title does not overwrite priority, points, or tags."""
    task = Task(
        team_id=team.id,
        created_by_id=team.owner_id,
        title="Original",
        priority=TaskPriority.LOW,
        points=3,
        tags=["keep-me"],
    )
    async_session.add(task)
    await async_session.commit()

    response = await client.put(
        f"/api/tasks/{task.id}",
        headers=owner_headers,
        params=_tp(team),
        json={"title": "Renamed"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Renamed"
    assert data["priority"] == "low"        # unchanged
    assert data["points"] == 3              # unchanged
    assert data["tags"] == ["keep-me"]      # unchanged


@pytest.mark.asyncio
async def test_update_task_all_fields(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    columns: list[Column],
    owner_headers: dict,
):
    """PUT can update every writable field in a single request."""
    col = columns[2]  # İncelemede
    task = Task(team_id=team.id, created_by_id=team.owner_id, title="Draft")
    async_session.add(task)
    await async_session.commit()

    response = await client.put(
        f"/api/tasks/{task.id}",
        headers=owner_headers,
        params=_tp(team),
        json={
            "title": "Final Feature",
            "description": "All details here",
            "column_id": col.id,
            "priority": "urgent",
            "points": 21,
            "tags": ["feature", "v2"],
            "progress": 75,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Final Feature"
    assert data["column_id"] == col.id
    assert data["priority"] == "urgent"
    assert data["points"] == 21
    assert data["tags"] == ["feature", "v2"]
    assert data["progress"] == 75


@pytest.mark.asyncio
async def test_update_task_not_found(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """PUT on a non-existent task ID returns 404."""
    response = await client.put(
        "/api/tasks/00000000-0000-0000-0000-000000000000",
        headers=owner_headers,
        params=_tp(team),
        json={"title": "Ghost update"},
    )
    assert response.status_code == 404


# ── MOVE tests ────────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_move_task_updates_db(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    columns: list[Column],
    owner_headers: dict,
):
    """PATCH /move returns ok=True and persists the new column_id in the DB."""
    todo, _, _, done = columns
    task = Task(team_id=team.id, created_by_id=team.owner_id, title="Finish me", column_id=todo.id)
    async_session.add(task)
    await async_session.commit()

    response = await client.patch(
        f"/api/tasks/{task.id}/move",
        headers=owner_headers,
        params=_tp(team),
        json={"column_id": done.id},
    )
    assert response.status_code == 200
    assert response.json()["ok"] is True

    # Verify the change actually persisted in the database
    await async_session.refresh(task)
    assert task.column_id == done.id


@pytest.mark.asyncio
async def test_move_task_foreign_column_rejected(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """Moving a task to a column from a different team returns 404."""
    task = Task(team_id=team.id, created_by_id=team.owner_id, title="Task")
    async_session.add(task)
    await async_session.commit()

    response = await client.patch(
        f"/api/tasks/{task.id}/move",
        headers=owner_headers,
        params=_tp(team),
        json={"column_id": "00000000-0000-0000-0000-000000000000"},
    )
    assert response.status_code == 404
    assert "Kolon bulunamadı" in response.json()["detail"]


@pytest.mark.asyncio
async def test_move_task_not_found(
    client: AsyncClient, team: Team, columns: list[Column], owner_headers: dict
):
    """Moving a non-existent task ID returns 404."""
    response = await client.patch(
        "/api/tasks/00000000-0000-0000-0000-000000000000/move",
        headers=owner_headers,
        params=_tp(team),
        json={"column_id": columns[0].id},
    )
    assert response.status_code == 404


# ── DELETE tests ──────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_delete_task_is_soft_delete(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """DELETE sets deleted_at (row stays in DB) and hides task from list endpoint."""
    task = Task(team_id=team.id, created_by_id=team.owner_id, title="Remove me")
    async_session.add(task)
    await async_session.commit()
    task_id = task.id

    response = await client.delete(
        f"/api/tasks/{task_id}",
        headers=owner_headers,
        params=_tp(team),
    )
    assert response.status_code == 204

    # Row still exists in DB
    db_row = await async_session.get(Task, task_id)
    assert db_row is not None, "Soft delete should NOT physically remove the row"
    assert db_row.deleted_at is not None, "deleted_at must be set after soft delete"

    # Task must not appear in list
    list_resp = await client.get("/api/tasks", headers=owner_headers, params=_tp(team))
    assert all(t["id"] != task_id for t in list_resp.json())


@pytest.mark.asyncio
async def test_delete_task_not_found(
    client: AsyncClient, team: Team, owner_headers: dict
):
    """Deleting a non-existent task ID returns 404."""
    response = await client.delete(
        "/api/tasks/00000000-0000-0000-0000-000000000000",
        headers=owner_headers,
        params=_tp(team),
    )
    assert response.status_code == 404


# ── BATCH tests ───────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_batch_move_updates_all_tasks(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    columns: list[Column],
    owner_headers: dict,
):
    """Batch move relocates every specified task and reports correct affected count."""
    todo, _, _, done = columns
    tasks = [
        Task(team_id=team.id, created_by_id=team.owner_id, title=f"Task {i}", column_id=todo.id)
        for i in range(3)
    ]
    for t in tasks:
        async_session.add(t)
    await async_session.commit()

    response = await client.post(
        "/api/tasks/batch",
        headers=owner_headers,
        params=_tp(team),
        json={"action": "move", "task_ids": [t.id for t in tasks], "column_id": done.id},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["ok"] is True
    assert data["affected"] == 3

    # Verify all rows moved in DB
    for t in tasks:
        await async_session.refresh(t)
        assert t.column_id == done.id


@pytest.mark.asyncio
async def test_batch_delete_soft_deletes_and_hides(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
):
    """Batch delete sets deleted_at on all selected tasks and removes them from list."""
    tasks = [
        Task(team_id=team.id, created_by_id=team.owner_id, title=f"Del {i}")
        for i in range(2)
    ]
    for t in tasks:
        async_session.add(t)
    await async_session.commit()
    task_ids = [t.id for t in tasks]

    response = await client.post(
        "/api/tasks/batch",
        headers=owner_headers,
        params=_tp(team),
        json={"action": "delete", "task_ids": task_ids},
    )
    assert response.status_code == 200
    assert response.json()["affected"] == 2

    # DB rows have deleted_at set
    for t in tasks:
        await async_session.refresh(t)
        assert t.deleted_at is not None

    # List endpoint returns nothing
    list_resp = await client.get("/api/tasks", headers=owner_headers, params=_tp(team))
    live_ids = {t["id"] for t in list_resp.json()}
    assert not any(tid in live_ids for tid in task_ids)


@pytest.mark.asyncio
@pytest.mark.parametrize("target_priority", ["low", "medium", "high", "urgent"])
async def test_batch_update_priority(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner_headers: dict,
    target_priority: str,
):
    """Batch priority update sets the new priority on all selected tasks."""
    tasks = [
        Task(team_id=team.id, created_by_id=team.owner_id, title=f"P{i}", priority=TaskPriority.LOW)
        for i in range(2)
    ]
    for t in tasks:
        async_session.add(t)
    await async_session.commit()

    response = await client.post(
        "/api/tasks/batch",
        headers=owner_headers,
        params=_tp(team),
        json={
            "action": "update_priority",
            "task_ids": [t.id for t in tasks],
            "priority": target_priority,
        },
    )
    assert response.status_code == 200
    assert response.json()["affected"] == 2

    # Confirm via list filter
    list_resp = await client.get(
        "/api/tasks",
        headers=owner_headers,
        params={"team_id": team.id, "priority": target_priority},
    )
    updated_ids = {t["id"] for t in list_resp.json()}
    for t in tasks:
        assert t.id in updated_ids, f"Task {t.id} should have priority={target_priority}"


@pytest.mark.asyncio
async def test_batch_cross_team_tasks_ignored(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    owner: User,
    owner_headers: dict,
):
    """Batch actions silently skip task IDs that belong to another team.

    This prevents cross-team data mutation even when the caller knows a foreign task ID.
    """
    team2 = Team(name="Other", description="", industry="x", owner_id=owner.id)
    async_session.add(team2)
    await async_session.commit()
    async_session.add(TeamMember(team_id=team2.id, user_id=owner.id, role=TeamRole.OWNER))
    await async_session.commit()

    foreign_task = Task(team_id=team2.id, created_by_id=owner.id, title="Foreign")
    own_task     = Task(team_id=team.id,  created_by_id=owner.id, title="Own")
    async_session.add(foreign_task)
    async_session.add(own_task)
    await async_session.commit()

    response = await client.post(
        "/api/tasks/batch",
        headers=owner_headers,
        params=_tp(team),  # team1's context
        json={"action": "delete", "task_ids": [foreign_task.id, own_task.id]},
    )
    assert response.status_code == 200
    # Only own_task belongs to team1 → affected == 1
    assert response.json()["affected"] == 1

    # Foreign task must NOT have been soft-deleted
    await async_session.refresh(foreign_task)
    assert foreign_task.deleted_at is None


# ── STATS tests ───────────────────────────────────────────────────────────────


@pytest.mark.asyncio
async def test_task_stats_correct_counts(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    columns: list[Column],
    owner_headers: dict,
):
    """Stats endpoint returns correct total, done count, and per-column breakdown."""
    todo, in_progress, review, done_col = columns

    tasks_data = [
        (todo,        "T1"),
        (in_progress, "T2"),
        (done_col,    "T3"),
        (done_col,    "T4"),
    ]
    for col, title in tasks_data:
        async_session.add(
            Task(team_id=team.id, created_by_id=team.owner_id, title=title, column_id=col.id)
        )
    await async_session.commit()

    response = await client.get("/api/tasks/stats", headers=owner_headers, params=_tp(team))
    assert response.status_code == 200
    data = response.json()

    assert data["total"] == 4
    assert data["done"] == 2              # 2 tasks in "Tamamlandı"
    assert "byColumn" in data

    by_col = {c["id"]: c["count"] for c in data["byColumn"]}
    assert by_col[todo.id] == 1
    assert by_col[in_progress.id] == 1
    assert by_col[done_col.id] == 2
    assert by_col.get(review.id, 0) == 0  # empty column still present


@pytest.mark.asyncio
async def test_task_stats_excludes_soft_deleted(
    client: AsyncClient,
    async_session: AsyncSession,
    team: Team,
    columns: list[Column],
    owner_headers: dict,
):
    """Soft-deleted tasks must not inflate the stats total or done count."""
    col = columns[0]
    live = Task(team_id=team.id, created_by_id=team.owner_id, title="Live",  column_id=col.id)
    dead = Task(team_id=team.id, created_by_id=team.owner_id, title="Dead",  column_id=col.id)
    async_session.add(live)
    async_session.add(dead)
    await async_session.commit()

    dead.deleted_at = datetime.now(timezone.utc)
    await async_session.commit()

    response = await client.get("/api/tasks/stats", headers=owner_headers, params=_tp(team))
    assert response.status_code == 200
    assert response.json()["total"] == 1
