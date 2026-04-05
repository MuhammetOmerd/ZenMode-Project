# backend/app/api/v1/tasks.py
"""Tasks API — Kanban tasks scoped to a team."""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task, TaskPriority
from app.models.column import Column
from app.services.event_publisher import publish_event

router = APIRouter()


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    description: Optional[str] = None
    column_id: Optional[str] = None
    points: Optional[int] = 0
    priority: Optional[str] = "medium"  # "low" | "medium" | "high" | "urgent"
    tags: Optional[list] = Field(default_factory=list)
    assignee_avatar: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    description: Optional[str] = None
    column_id: Optional[str] = None
    points: Optional[int] = None
    tags: Optional[list] = None
    assignee_avatar: Optional[str] = None
    progress: Optional[int] = Field(None, ge=0, le=100)
    priority: Optional[str] = None  # "low" | "medium" | "high" | "urgent"


class TaskMove(BaseModel):
    column_id: str


class BatchRequest(BaseModel):
    action: str = Field(..., pattern="^(move|delete|update_priority)$")
    task_ids: List[str] = Field(..., min_length=1)
    column_id: Optional[str] = None
    priority: Optional[str] = None


def _task_out(task: Task) -> dict:
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "column_id": task.column_id,
        "points": task.points or 0,
        "tags": task.tags or [],
        "priority": task.priority.value if hasattr(task.priority, "value") else (task.priority or "medium"),
        "progress": task.progress,
        "assignee_avatar": task.assignee_avatar,
        "team_id": task.team_id,
        "created_at": task.created_at.isoformat(),
        "updated_at": task.updated_at.isoformat(),
    }


@router.get("/stats")
async def task_stats(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    tasks_result = await db.execute(select(Task).where(Task.team_id == team_id))
    tasks = tasks_result.scalars().all()

    cols_result = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    columns = cols_result.scalars().all()

    total = len(tasks)
    done_col = next((c for c in columns if "tamamlan" in c.title.lower()), None)
    done = sum(1 for t in tasks if t.column_id == done_col.id) if done_col else 0

    by_column = [
        {"id": c.id, "title": c.title, "count": sum(1 for t in tasks if t.column_id == c.id)}
        for c in columns
    ]
    return {"total": total, "done": done, "byColumn": by_column}


@router.get("")
async def list_tasks(
    team_id: str,
    column_id: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=500, ge=1, le=1000),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Task).where(Task.team_id == team_id)
    if column_id:
        query = query.where(Task.column_id == column_id)
    if priority:
        query = query.where(Task.priority == priority)
    if search:
        query = query.where(Task.title.ilike(f"%{search}%"))
    query = query.order_by(Task.created_at.desc()).offset(skip).limit(limit)

    result = await db.execute(query)
    return [_task_out(t) for t in result.scalars().all()]


@router.post("", status_code=201)
async def create_task(
    team_id: str,
    body: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Cast priority string → enum (Task.priority is SQLEnum[TaskPriority])
    try:
        priority_val = TaskPriority(body.priority or "medium")
    except ValueError:
        priority_val = TaskPriority.MEDIUM

    task = Task(
        team_id=team_id,
        created_by_id=current_user.id,
        title=body.title,
        description=body.description,
        column_id=body.column_id,
        points=body.points or 0,
        tags=body.tags or [],
        priority=priority_val,
        assignee_avatar=body.assignee_avatar,
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
    await publish_event(team_id, "task.created", _task_out(task), user_id=current_user.id)
    return _task_out(task)


@router.get("/{task_id}")
async def get_task(
    task_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.team_id == team_id)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")
    return _task_out(task)


@router.put("/{task_id}")
async def update_task(
    task_id: str,
    team_id: str,
    body: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.team_id == team_id)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")

    for field, val in body.model_dump(exclude_none=True).items():
        setattr(task, field, val)

    await db.commit()
    await db.refresh(task)
    await publish_event(team_id, "task.updated", _task_out(task), user_id=current_user.id)
    return _task_out(task)


@router.patch("/{task_id}/move")
async def move_task(
    task_id: str,
    team_id: str,
    body: TaskMove,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.team_id == team_id)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")
    task.column_id = body.column_id
    await db.commit()
    await publish_event(
        team_id, "task.moved",
        {"task_id": task_id, "column_id": body.column_id},
        user_id=current_user.id,
    )
    return {"ok": True}


@router.delete("/{task_id}", status_code=204)
async def delete_task(
    task_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.team_id == team_id)
    )
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Görev bulunamadı")
    await db.delete(task)
    await db.commit()
    await publish_event(team_id, "task.deleted", {"task_id": task_id}, user_id=current_user.id)


@router.post("/batch")
async def batch_action(
    team_id: str,
    body: BatchRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Task).where(Task.id.in_(body.task_ids), Task.team_id == team_id)
    )
    tasks = result.scalars().all()

    if body.action == "move" and body.column_id:
        for t in tasks:
            t.column_id = body.column_id
    elif body.action == "delete":
        for t in tasks:
            await db.delete(t)
    elif body.action == "update_priority" and body.priority:
        try:
            priority_val = TaskPriority(body.priority)
        except ValueError:
            priority_val = TaskPriority.MEDIUM
        for t in tasks:
            t.priority = priority_val

    await db.commit()
    return {"ok": True, "affected": len(tasks)}
