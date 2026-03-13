import uuid
from typing import Optional, List, Dict, Any
from sqlalchemy import select, asc, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.task import Task, TaskStatus, TaskPriority
from app.models.team import Team

class TaskService:
    """Business logic for Task management."""

    @staticmethod
    async def create_task(db: AsyncSession, team_id: str, data: Dict[str, Any], created_by_id: str) -> Task:
        """Create a new task."""
        # Ensure team exists
        team = await db.get(Team, team_id)
        if not team:
            raise ValueError(f"Team {team_id} not found")

        task = Task(
            team_id=team_id,
            created_by_id=created_by_id,
            title=data.get("title"),
            description=data.get("description"),
            status=TaskStatus(data.get("status", "todo")),
            priority=TaskPriority(data.get("priority", "medium")),
            difficulty_level=data.get("difficulty_level", 5),
            due_date=data.get("due_date"),
        )
        if "assignee_id" in data and data["assignee_id"]:
            task.assignee_id = data["assignee_id"]

        db.add(task)
        await db.commit()
        await db.refresh(task)
        return task

    @staticmethod
    async def get_task(db: AsyncSession, task_id: str) -> Optional[Task]:
        """Get a task by ID."""
        return await db.get(Task, task_id)

    @staticmethod
    async def list_tasks(db: AsyncSession, team_id: str, filters: Dict[str, Any] = None) -> List[Task]:
        """List tasks for a team with optional filters."""
        stmt = select(Task).where(Task.team_id == team_id)
        
        if filters:
            if "status" in filters and filters["status"]:
                stmt = stmt.where(Task.status == filters["status"])
            if "assignee_id" in filters and filters["assignee_id"]:
                stmt = stmt.where(Task.assignee_id == filters["assignee_id"])
            if "priority" in filters and filters["priority"]:
                stmt = stmt.where(Task.priority == filters["priority"])
                
        # Order by created_at descending by default
        stmt = stmt.order_by(desc(Task.created_at))
        
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def update_task_status(db: AsyncSession, task_id: str, status: str) -> Optional[Task]:
        """Update task status."""
        task = await db.get(Task, task_id)
        if not task:
            return None
            
        try:
            task.status = TaskStatus(status)
        except ValueError:
            raise ValueError(f"Invalid status: {status}")
            
        db.add(task)
        await db.commit()
        await db.refresh(task)
        return task

    @staticmethod
    async def assign_task(db: AsyncSession, task_id: str, user_id: str) -> Optional[Task]:
        """Assign task to a user."""
        task = await db.get(Task, task_id)
        if not task:
            return None
            
        task.assignee_id = user_id
        db.add(task)
        await db.commit()
        await db.refresh(task)
        return task

task_service = TaskService()
