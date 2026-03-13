"""
Tasks API Routes - In-Memory Store for Task Assignment Module
"""
from typing import Annotated, List, Dict
from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.schemas.task import TaskCreate, TaskResponse, TaskUpdate

router = APIRouter()

# Global in-memory data store for tasks
# Format: { "task_uuid": TaskResponse_dict }
MOCK_TASKS: Dict[str, dict] = {}


@router.get("/", response_model=List[TaskResponse])
async def list_tasks(
    team_id: str = None,
    db: AsyncSession = Depends(get_db)  # kept for dependency compatibility
):
    """List tasks for a team or user (In-Memory)."""
    # Return all in-memory tasks
    return list(MOCK_TASKS.values())


@router.post("/", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
async def create_task(
    task_data: TaskCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new task (In-Memory)."""
    task_id = str(uuid.uuid4())
    now = datetime.utcnow()
    
    # Create the task dictionary according to TaskResponse schema
    new_task = {
        "id": task_id,
        "title": task_data.title,
        "description": task_data.description,
        "priority": task_data.priority,
        "difficulty_level": task_data.difficulty_level,
        "due_date": task_data.due_date,
        "team_id": task_data.team_id or "default_team",
        "assignee_id": task_data.assignee_id,
        "created_by_id": "local_test_user_id",
        "status": "todo",  # Default status
        "skill_match_score": None,
        "ai_recommendations": None,
        "created_at": now,
        "completed_at": None,
    }
    
    MOCK_TASKS[task_id] = new_task
    return new_task


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(
    task_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Get task details (In-Memory)."""
    task = MOCK_TASKS.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.patch("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: str,
    task_data: TaskUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Update a task (In-Memory)."""
    task = MOCK_TASKS.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    update_data = task_data.dict(exclude_unset=True)
    task.update(update_data)
    
    if task.get("status") == "completed" and not task.get("completed_at"):
        task["completed_at"] = datetime.utcnow()
        
    MOCK_TASKS[task_id] = task
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_task(
    task_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Delete a task (In-Memory)."""
    if task_id not in MOCK_TASKS:
        raise HTTPException(status_code=404, detail="Task not found")
    del MOCK_TASKS[task_id]
