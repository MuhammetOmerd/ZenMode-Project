import pytest
from app.services.task_service import task_service
from app.models.user import User
from app.models.team import Team
from app.models.task import TaskStatus, TaskPriority

@pytest.mark.asyncio
async def test_create_task(async_session):
    # 1. Setup mock user & team
    user = User(
        email="test_creator@example.com",
        full_name="Creator User",
        hashed_password="securepasswordhash",
        is_active=True
    )
    async_session.add(user)
    await async_session.commit()
    await async_session.refresh(user)

    team = Team(
        name="Test Team",
        owner_id=user.id
    )
    async_session.add(team)
    await async_session.commit()
    await async_session.refresh(team)

    # 2. Test create_task
    data = {"title": "Test Task", "description": "This is a test task"}
    task = await task_service.create_task(async_session, team.id, data, user.id)
    
    assert task.id is not None
    assert task.title == "Test Task"
    assert task.team_id == team.id
    assert task.created_by_id == user.id
    assert task.status == TaskStatus.TODO

@pytest.mark.asyncio
async def test_get_task(async_session):
    user = User(email="test2@example.com", full_name="User", hashed_password="pw", is_active=True)
    async_session.add(user)
    await async_session.commit()
    await async_session.refresh(user)

    team = Team(name="Team 2", owner_id=user.id)
    async_session.add(team)
    await async_session.commit()
    await async_session.refresh(team)

    task = await task_service.create_task(async_session, team.id, {"title": "Get Me"}, user.id)
    
    fetched = await task_service.get_task(async_session, task.id)
    assert fetched is not None
    assert fetched.id == task.id

@pytest.mark.asyncio
async def test_list_tasks(async_session):
    user = User(email="test3@example.com", full_name="User", hashed_password="pw", is_active=True)
    async_session.add(user)
    await async_session.commit()
    await async_session.refresh(user)

    team = Team(name="Team 3", owner_id=user.id)
    async_session.add(team)
    await async_session.commit()
    await async_session.refresh(team)

    await task_service.create_task(async_session, team.id, {"title": "T1", "status": "todo"}, user.id)
    await task_service.create_task(async_session, team.id, {"title": "T2", "status": "in_progress"}, user.id)

    tasks_all = await task_service.list_tasks(async_session, team.id)
    assert len(tasks_all) >= 2

    tasks_todo = await task_service.list_tasks(async_session, team.id, {"status": "todo"})
    assert all(t.status == TaskStatus.TODO for t in tasks_todo)

@pytest.mark.asyncio
async def test_update_task_status(async_session):
    user = User(email="test4@example.com", full_name="User", hashed_password="pw", is_active=True)
    async_session.add(user)
    await async_session.commit()
    await async_session.refresh(user)

    team = Team(name="Team 4", owner_id=user.id)
    async_session.add(team)
    await async_session.commit()
    await async_session.refresh(team)

    task = await task_service.create_task(async_session, team.id, {"title": "Update Me"}, user.id)
    updated = await task_service.update_task_status(async_session, task.id, "in_progress")
    
    assert updated.status == TaskStatus.IN_PROGRESS

@pytest.mark.asyncio
async def test_assign_task(async_session):
    user = User(email="test5@example.com", full_name="User", hashed_password="pw", is_active=True)
    assignee = User(email="assigned@example.com", full_name="Assignee", hashed_password="pw", is_active=True)
    async_session.add(user)
    async_session.add(assignee)
    await async_session.commit()
    await async_session.refresh(user)
    await async_session.refresh(assignee)

    team = Team(name="Team 5", owner_id=user.id)
    async_session.add(team)
    await async_session.commit()
    await async_session.refresh(team)

    task = await task_service.create_task(async_session, team.id, {"title": "Assign Me"}, user.id)
    assigned_task = await task_service.assign_task(async_session, task.id, assignee.id)
    
    assert assigned_task.assignee_id == assignee.id
