# JSON → PostgreSQL Migration Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate all JSON-backed API endpoints to PostgreSQL with team-scoped data isolation.

**Architecture:** Every entity gets a SQLAlchemy model with `team_id` FK. Endpoints accept `team_id` as a query parameter (same pattern as existing `risks.py`). Frontend passes `team_id` for all affected calls. `teamai_data.json` remains untouched until Group 3 is migrated.

**Tech Stack:** FastAPI 0.109, SQLAlchemy 2.0 (async/asyncpg), Alembic 1.13, PostgreSQL 15, Next.js 15, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-19-json-to-postgres-migration-design.md`

---

## Chunk 1: Group 1 Models + Migration

### Task 1: Update alembic/env.py

**Files:**
- Modify: `backend/alembic/env.py:15`

- [ ] **Step 1: Add new model imports to env.py**

Open `backend/alembic/env.py` and ADD these two lines **after** line 15 (keep the existing line intact):

```python
# Keep existing line:
from app.models import user, team, task, daily_report, reward
# ADD these two lines below it:
from app.models import column, workflow_node, workflow_dependency, bottleneck
from app.models import dashboard_stat, risk_scenario, ai_suggestion, project_velocity
```

- [ ] **Step 2: Commit**

```bash
git add backend/alembic/env.py
git commit -m "chore: register Group 1 models in alembic env"
```

---

### Task 2: Create Column Model

**Files:**
- Create: `backend/app/models/column.py`
- Modify: `backend/app/models/__init__.py` (if exists, else skip)

- [ ] **Step 1: Create the file**

```python
# backend/app/models/column.py
"""Column model — Kanban board columns scoped to a team."""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Column(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "columns"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    position: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (
        Index("ix_columns_team_id", "team_id"),
    )
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/models/column.py
git commit -m "feat: add Column SQLAlchemy model"
```

---

### Task 3: Extend Task Model

**Files:**
- Modify: `backend/app/models/task.py`

The existing Task model has `team_id` already. We need to add kanban-specific fields.

- [ ] **Step 1: Add kanban fields to Task**

Add these imports and fields to `backend/app/models/task.py`:

```python
# Add to imports at top:
from sqlalchemy import String, ForeignKey, Enum as SQLEnum, JSON, Integer, Float, Text, DateTime, Index

# Add these fields inside the Task class (after existing fields):
    # Kanban board fields
    column_id: Mapped[str] = mapped_column(
        ForeignKey("columns.id", use_alter=True, name="fk_tasks_column_id"),
        nullable=True
    )
    points: Mapped[int] = mapped_column(Integer, default=0)
    tags: Mapped[list] = mapped_column(JSON, default=list)
    progress: Mapped[int] = mapped_column(Integer, nullable=True)
    assignee_avatar: Mapped[str] = mapped_column(String(500), nullable=True)

    __table_args__ = (
        Index("ix_tasks_team_id", "team_id"),
    )
```

Note: `use_alter=True` defers the FK constraint creation so columns table can be created first in the migration.

- [ ] **Step 2: Commit**

```bash
git add backend/app/models/task.py
git commit -m "feat: extend Task model with kanban fields"
```

---

### Task 4: Create Workflow Models

**Files:**
- Create: `backend/app/models/workflow_node.py`
- Create: `backend/app/models/workflow_dependency.py`
- Create: `backend/app/models/bottleneck.py`

- [ ] **Step 1: Create workflow_node.py**

```python
# backend/app/models/workflow_node.py
"""WorkflowNode — represents a phase/node in a team's workflow map."""
from sqlalchemy import String, Integer, Float, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class WorkflowNode(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workflow_nodes"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    department_name: Mapped[str] = mapped_column(String(200), nullable=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(50), default="on_track")
    x: Mapped[float] = mapped_column(Float, default=0.0)
    y: Mapped[float] = mapped_column(Float, default=0.0)

    __table_args__ = (
        Index("ix_workflow_nodes_team_id", "team_id"),
    )
```

- [ ] **Step 2: Create workflow_dependency.py**

```python
# backend/app/models/workflow_dependency.py
"""WorkflowDependency — directed edge between two WorkflowNodes."""
from sqlalchemy import ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class WorkflowDependency(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workflow_dependencies"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    source_id: Mapped[str] = mapped_column(ForeignKey("workflow_nodes.id"), nullable=False)
    target_id: Mapped[str] = mapped_column(ForeignKey("workflow_nodes.id"), nullable=False)

    __table_args__ = (
        Index("ix_workflow_dependencies_team_id", "team_id"),
    )
```

- [ ] **Step 3: Create bottleneck.py**

```python
# backend/app/models/bottleneck.py
"""Bottleneck — a blocking issue tracked per team."""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Bottleneck(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "bottlenecks"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    severity: Mapped[str] = mapped_column(String(50), default="medium")
    delay_days: Mapped[int] = mapped_column(Integer, default=0)
    assigned_to: Mapped[str] = mapped_column(String(200), nullable=True)

    __table_args__ = (
        Index("ix_bottlenecks_team_id", "team_id"),
    )
```

- [ ] **Step 4: Commit**

```bash
git add backend/app/models/workflow_node.py backend/app/models/workflow_dependency.py backend/app/models/bottleneck.py
git commit -m "feat: add WorkflowNode, WorkflowDependency, Bottleneck models"
```

---

### Task 5: Create Analytics Models

**Files:**
- Create: `backend/app/models/dashboard_stat.py`
- Create: `backend/app/models/risk_scenario.py`
- Create: `backend/app/models/ai_suggestion.py`
- Create: `backend/app/models/project_velocity.py`

- [ ] **Step 1: Create dashboard_stat.py**

```python
# backend/app/models/dashboard_stat.py
"""DashboardStat — key/value store for per-team dashboard metrics."""
from sqlalchemy import String, JSON, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class DashboardStat(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "dashboard_stats"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    key: Mapped[str] = mapped_column(String(100), nullable=False)
    value: Mapped[dict] = mapped_column(JSON, nullable=True)

    __table_args__ = (
        UniqueConstraint("team_id", "key", name="uq_dashboard_stats_team_key"),
        Index("ix_dashboard_stats_team_id", "team_id"),
    )
```

- [ ] **Step 2: Create risk_scenario.py**

```python
# backend/app/models/risk_scenario.py
"""RiskScenario — optimistic/realistic/pessimistic risk projection per team."""
from sqlalchemy import String, JSON, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class RiskScenario(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "risk_scenarios"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    scenario_type: Mapped[str] = mapped_column(String(50), nullable=False)  # optimistic | realistic | pessimistic
    data: Mapped[dict] = mapped_column(JSON, nullable=True)

    __table_args__ = (
        UniqueConstraint("team_id", "scenario_type", name="uq_risk_scenarios_team_type"),
        Index("ix_risk_scenarios_team_id", "team_id"),
    )
```

- [ ] **Step 3: Create ai_suggestion.py**

```python
# backend/app/models/ai_suggestion.py
"""AiSuggestion — AI-generated recommendation for a team."""
from sqlalchemy import String, Text, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class AiSuggestion(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "ai_suggestions"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    impact: Mapped[str] = mapped_column(String(100), nullable=True)
    recommendation: Mapped[str] = mapped_column(Text, nullable=True)

    __table_args__ = (
        Index("ix_ai_suggestions_team_id", "team_id"),
    )
```

- [ ] **Step 4: Create project_velocity.py**

```python
# backend/app/models/project_velocity.py
"""ProjectVelocity — sprint velocity data point per team."""
from sqlalchemy import String, Integer, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ProjectVelocity(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "project_velocity"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    period: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g. "H1", "H2"
    value: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (
        Index("ix_project_velocity_team_id", "team_id"),
    )
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/dashboard_stat.py backend/app/models/risk_scenario.py backend/app/models/ai_suggestion.py backend/app/models/project_velocity.py
git commit -m "feat: add analytics models (DashboardStat, RiskScenario, AiSuggestion, ProjectVelocity)"
```

---

### Task 6: Create and Run Group 1 Migration

**Files:**
- Create: `backend/alembic/versions/GROUP_1_core_workflow_risk.py` (generated by Alembic)

- [ ] **Step 1: Enter the backend Docker container**

```bash
docker exec -it zenteam-backend bash
```

- [ ] **Step 2: Generate migration**

```bash
alembic revision --autogenerate -m "GROUP_1_core_workflow_risk"
```

Expected: new file created in `alembic/versions/`

- [ ] **Step 3: Verify migration file**

Open the generated file. Check that table creation order is:
1. `columns` table
2. `tasks` table alterations (adding new columns + deferred FK to columns)
3. `workflow_nodes`
4. `workflow_dependencies` (FK to workflow_nodes)
5. `bottlenecks`
6. `dashboard_stats`
7. `risk_scenarios`
8. `ai_suggestions`
9. `project_velocity`

If Alembic ordered them wrong, manually reorder the `op.create_table` calls in `upgrade()`.

- [ ] **Step 4: Run migration**

```bash
alembic upgrade head
```

Expected output: no errors, all tables created.

- [ ] **Step 5: Verify tables exist**

```bash
# Inside the container, connect to psql:
python -c "
import asyncio
from app.core.database import async_session
from sqlalchemy import text

async def check():
    async with async_session() as db:
        r = await db.execute(text(\"SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename\"))
        print([row[0] for row in r.all()])

asyncio.run(check())
"
```

Expected: `columns`, `tasks`, `workflow_nodes`, `workflow_dependencies`, `bottlenecks`, `dashboard_stats`, `risk_scenarios`, `ai_suggestions`, `project_velocity` all in the list.

- [ ] **Step 6: Exit container and commit**

```bash
exit
git add backend/alembic/versions/
git commit -m "feat: Group 1 database migration — core + workflow + analytics tables"
```

---

## Chunk 2: Group 1 Endpoints

### Task 7: Rewrite columns.py

**Files:**
- Modify: `backend/app/api/v1/columns.py`

- [ ] **Step 1: Replace columns.py entirely**

```python
# backend/app/api/v1/columns.py
"""Columns API — Kanban board columns scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.column import Column

router = APIRouter()


class ColumnCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    position: Optional[int] = 0


class ColumnUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    position: Optional[int] = None


def _col_out(col: Column) -> dict:
    return {
        "id": col.id,
        "title": col.title,
        "position": col.position,
        "team_id": col.team_id,
        "created_at": col.created_at.isoformat(),
        "updated_at": col.updated_at.isoformat(),
    }


@router.get("")
async def list_columns(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    return [_col_out(c) for c in result.scalars().all()]


@router.post("", status_code=201)
async def create_column(
    team_id: str,
    body: ColumnCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    col = Column(team_id=team_id, title=body.title, position=body.position)
    db.add(col)
    await db.commit()
    await db.refresh(col)
    return _col_out(col)


@router.put("/{col_id}")
async def update_column(
    col_id: str,
    team_id: str,
    body: ColumnUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Column).where(Column.id == col_id, Column.team_id == team_id)
    )
    col = result.scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Kolon bulunamadı")
    if body.title is not None:
        col.title = body.title
    if body.position is not None:
        col.position = body.position
    await db.commit()
    await db.refresh(col)
    return _col_out(col)


@router.delete("/{col_id}", status_code=204)
async def delete_column(
    col_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Column).where(Column.id == col_id, Column.team_id == team_id)
    )
    col = result.scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Kolon bulunamadı")
    await db.delete(col)
    await db.commit()
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/columns.py
git commit -m "feat: rewrite columns.py — PostgreSQL + team scoping"
```

---

### Task 8: Rewrite tasks.py

**Files:**
- Modify: `backend/app/api/v1/tasks.py`

- [ ] **Step 1: Replace tasks.py entirely**

```python
# backend/app/api/v1/tasks.py
"""Tasks API — Kanban tasks scoped to a team."""
from typing import Optional, List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task, TaskPriority
from app.models.column import Column

router = APIRouter()


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    column_id: Optional[str] = None
    points: Optional[int] = 0
    priority: Optional[str] = "medium"  # "low" | "medium" | "high" | "urgent"
    tags: Optional[list] = Field(default_factory=list)
    assignee_avatar: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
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
    query = query.order_by(Task.created_at.desc())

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
        column_id=body.column_id,
        points=body.points or 0,
        tags=body.tags or [],
        priority=priority_val,
        assignee_avatar=body.assignee_avatar,
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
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
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/tasks.py
git commit -m "feat: rewrite tasks.py — PostgreSQL + team scoping"
```

---

### Task 9: Seed Default Columns on Team Creation

**Files:**
- Modify: `backend/app/api/v1/teams.py`

- [ ] **Step 1: Check if crud_team.create_team commits internally**

Read `backend/app/crud/team.py` and look at the `create_team` function. Determine if it calls `await db.commit()` or only `await db.flush()`.

- If it **commits**: the team object is returned already committed. Add columns to the session and call `await db.commit()` once more — this is safe.
- If it **flushes only**: add columns to the session before the commit, then call `await db.commit()` once to persist both team and columns atomically.

- [ ] **Step 3: Add column seeding to create_team endpoint**

In `backend/app/api/v1/teams.py`, add the Column import at the top and modify the `create_team` endpoint:

```python
# Add to imports:
from app.models.column import Column

# Replace create_team endpoint:
@router.post("", response_model=TeamResponse, status_code=status.HTTP_201_CREATED)
async def create_team(
    team_data: TeamCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Create a new team/workspace and seed default columns."""
    team = await crud_team.create_team(db=db, team_in=team_data, owner_id=current_user.id)

    # Seed 4 default kanban columns
    default_columns = [
        Column(team_id=team.id, title="Yapılacaklar", position=0),
        Column(team_id=team.id, title="Devam Ediyor",  position=1),
        Column(team_id=team.id, title="İncelemede",    position=2),
        Column(team_id=team.id, title="Tamamlandı",    position=3),
    ]
    db.add_all(default_columns)
    await db.commit()

    return team
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/teams.py
git commit -m "feat: seed 4 default kanban columns on team creation"
```

---

### Task 10: Rewrite workflow.py

**Files:**
- Modify: `backend/app/api/v1/workflow.py`

- [ ] **Step 1: Replace workflow.py**

```python
# backend/app/api/v1/workflow.py
"""Workflow API — nodes, dependencies, bottlenecks scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.workflow_node import WorkflowNode
from app.models.workflow_dependency import WorkflowDependency
from app.models.bottleneck import Bottleneck

router = APIRouter()


# ── Pydantic schemas ──────────────────────────────────────────────

class NodeCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    department_name: Optional[str] = None
    progress: Optional[int] = Field(0, ge=0, le=100)
    status: Optional[str] = "on_track"
    x: Optional[float] = 0.0
    y: Optional[float] = 0.0


class NodeUpdate(BaseModel):
    name: Optional[str] = None
    department_name: Optional[str] = None
    progress: Optional[int] = Field(None, ge=0, le=100)
    status: Optional[str] = None
    x: Optional[float] = None
    y: Optional[float] = None


class DepCreate(BaseModel):
    source_id: str
    target_id: str


class BottleneckCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=300)
    severity: Optional[str] = "medium"
    delay_days: Optional[int] = 0
    assigned_to: Optional[str] = None


def _node_out(n: WorkflowNode) -> dict:
    return {
        "id": n.id, "name": n.name, "department_name": n.department_name,
        "progress": n.progress, "status": n.status, "x": n.x, "y": n.y,
        "team_id": n.team_id,
    }


def _dep_out(d: WorkflowDependency) -> dict:
    return {"id": d.id, "source_id": d.source_id, "target_id": d.target_id, "team_id": d.team_id}


def _bn_out(b: Bottleneck) -> dict:
    return {
        "id": b.id, "name": b.name, "severity": b.severity,
        "delay_days": b.delay_days, "assigned_to": b.assigned_to, "team_id": b.team_id,
    }


# ── Nodes ─────────────────────────────────────────────────────────

@router.get("/nodes")
async def list_nodes(team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowNode).where(WorkflowNode.team_id == team_id))
    return [_node_out(n) for n in r.scalars().all()]


@router.post("/nodes", status_code=201)
async def create_node(team_id: str, body: NodeCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    node = WorkflowNode(team_id=team_id, **body.model_dump())
    db.add(node)
    await db.commit()
    await db.refresh(node)
    return _node_out(node)


@router.put("/nodes/{node_id}")
async def update_node(node_id: str, team_id: str, body: NodeUpdate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowNode).where(WorkflowNode.id == node_id, WorkflowNode.team_id == team_id))
    node = r.scalar_one_or_none()
    if not node:
        raise HTTPException(404, "Node bulunamadı")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(node, k, v)
    await db.commit()
    await db.refresh(node)
    return _node_out(node)


@router.delete("/nodes/{node_id}", status_code=204)
async def delete_node(node_id: str, team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowNode).where(WorkflowNode.id == node_id, WorkflowNode.team_id == team_id))
    node = r.scalar_one_or_none()
    if not node:
        raise HTTPException(404, "Node bulunamadı")
    await db.delete(node)
    await db.commit()


# ── Dependencies ──────────────────────────────────────────────────

@router.get("/dependencies")
async def list_deps(team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowDependency).where(WorkflowDependency.team_id == team_id))
    return [_dep_out(d) for d in r.scalars().all()]


@router.post("/dependencies", status_code=201)
async def create_dep(team_id: str, body: DepCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    dep = WorkflowDependency(team_id=team_id, source_id=body.source_id, target_id=body.target_id)
    db.add(dep)
    await db.commit()
    await db.refresh(dep)
    return _dep_out(dep)


@router.delete("/dependencies/{dep_id}", status_code=204)
async def delete_dep(dep_id: str, team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowDependency).where(WorkflowDependency.id == dep_id, WorkflowDependency.team_id == team_id))
    dep = r.scalar_one_or_none()
    if not dep:
        raise HTTPException(404, "Bağımlılık bulunamadı")
    await db.delete(dep)
    await db.commit()


# ── Bottlenecks ───────────────────────────────────────────────────

@router.get("/bottlenecks")
async def list_bottlenecks(team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(Bottleneck).where(Bottleneck.team_id == team_id))
    return [_bn_out(b) for b in r.scalars().all()]


@router.post("/bottlenecks", status_code=201)
async def create_bottleneck(team_id: str, body: BottleneckCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    bn = Bottleneck(team_id=team_id, **body.model_dump())
    db.add(bn)
    await db.commit()
    await db.refresh(bn)
    return _bn_out(bn)


@router.delete("/bottlenecks/{bn_id}", status_code=204)
async def delete_bottleneck(bn_id: str, team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(Bottleneck).where(Bottleneck.id == bn_id, Bottleneck.team_id == team_id))
    bn = r.scalar_one_or_none()
    if not bn:
        raise HTTPException(404, "Darboğaz bulunamadı")
    await db.delete(bn)
    await db.commit()
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/workflow.py
git commit -m "feat: rewrite workflow.py — PostgreSQL + team scoping"
```

---

### Task 11: Rewrite dashboard.py

**Files:**
- Modify: `backend/app/api/v1/dashboard.py`

- [ ] **Step 1: Replace dashboard.py**

```python
# backend/app/api/v1/dashboard.py
"""Dashboard API — summary stats scoped to a team."""
from typing import Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, insert
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task
from app.models.column import Column
from app.models.dashboard_stat import DashboardStat

router = APIRouter()


class StatUpsert(BaseModel):
    key: str
    value: Any


@router.get("/summary")
async def get_summary(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Returns computed summary from real task data + stored custom stats."""
    tasks_r = await db.execute(select(Task).where(Task.team_id == team_id))
    tasks = tasks_r.scalars().all()

    cols_r = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    columns = cols_r.scalars().all()

    total_tasks = len(tasks)
    done_col = next((c for c in columns if "tamamlan" in c.title.lower()), None)
    done_tasks = sum(1 for t in tasks if t.column_id == done_col.id) if done_col else 0
    completion_rate = round((done_tasks / total_tasks * 100) if total_tasks else 0)

    # Fetch custom stored stats
    stats_r = await db.execute(select(DashboardStat).where(DashboardStat.team_id == team_id))
    custom_stats = {s.key: s.value for s in stats_r.scalars().all()}

    return {
        "global": {
            "totalTasks": total_tasks,
            "doneTasks": done_tasks,
            "completionRate": completion_rate,
            "healthScore": custom_stats.get("healthScore", completion_rate),
            "healthTrend": custom_stats.get("healthTrend", "+0%"),
        },
        "columns": [
            {"id": c.id, "title": c.title, "count": sum(1 for t in tasks if t.column_id == c.id)}
            for c in columns
        ],
    }


@router.post("/stats/upsert")
async def upsert_stat(
    team_id: str,
    body: StatUpsert,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upsert a custom dashboard stat for a team."""
    stmt = pg_insert(DashboardStat).values(
        team_id=team_id, key=body.key, value=body.value
    ).on_conflict_do_update(
        constraint="uq_dashboard_stats_team_key",
        set_={"value": body.value}
    )
    await db.execute(stmt)
    await db.commit()
    return {"ok": True}
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/dashboard.py
git commit -m "feat: rewrite dashboard.py — computed stats from PostgreSQL"
```

---

### Task 12: Delete risk.py, Extend risks.py

**Files:**
- Delete: `backend/app/api/v1/risk.py`
- Modify: `backend/app/api/v1/risks.py`
- Modify: `backend/app/main.py` (remove risk.py router registration)

- [ ] **Step 1: Check how risk.py is registered in main.py**

```bash
grep -n "risk" backend/app/main.py
```

Note the exact router prefix for `risk.py` (likely `/api/risk`).

- [ ] **Step 2: Remove risk.py router from main.py**

Find and delete the line that imports/includes `risk.py`'s router in `backend/app/main.py`. Keep the `risks.py` router registration.

- [ ] **Step 3: Add RiskScenario endpoints to risks.py**

Append to `backend/app/api/v1/risks.py`:

```python
# Add to imports:
from app.models.risk_scenario import RiskScenario
from app.models.ai_suggestion import AiSuggestion
from app.models.project_velocity import ProjectVelocity

# Add these endpoints:

@router.get("/scenarios")
async def list_scenarios(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(select(RiskScenario).where(RiskScenario.team_id == team_id))
    return [{"id": s.id, "scenario_type": s.scenario_type, "data": s.data} for s in r.scalars().all()]


class ScenarioUpsert(BaseModel):
    scenario_type: str  # "optimistic" | "realistic" | "pessimistic"
    data: dict


@router.post("/scenarios", status_code=201)
async def upsert_scenario(
    team_id: str,
    body: ScenarioUpsert,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    stmt = pg_insert(RiskScenario).values(
        team_id=team_id, scenario_type=body.scenario_type, data=body.data
    ).on_conflict_do_update(
        constraint="uq_risk_scenarios_team_type",
        set_={"data": body.data}
    )
    await db.execute(stmt)
    await db.commit()
    return {"ok": True}


@router.get("/velocity")
async def list_velocity(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(select(ProjectVelocity).where(ProjectVelocity.team_id == team_id).order_by(ProjectVelocity.created_at))
    return [{"id": v.id, "period": v.period, "value": v.value} for v in r.scalars().all()]
```

- [ ] **Step 4: Delete risk.py**

```bash
rm backend/app/api/v1/risk.py
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/api/v1/risks.py backend/app/main.py
git rm backend/app/api/v1/risk.py
git commit -m "feat: delete risk.py, extend risks.py with scenario + velocity endpoints"
```

---

### Task 13: Rewrite ai.py

**Files:**
- Modify: `backend/app/api/v1/ai.py`

- [ ] **Step 1: Replace ai.py**

```python
# backend/app/api/v1/ai.py
"""AI Suggestions API — scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.ai_suggestion import AiSuggestion

router = APIRouter()


class SuggestionCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    description: Optional[str] = None
    impact: Optional[str] = None
    recommendation: Optional[str] = None


def _out(s: AiSuggestion) -> dict:
    return {
        "id": s.id, "title": s.title, "description": s.description,
        "impact": s.impact, "recommendation": s.recommendation,
        "created_at": s.created_at.isoformat(),
    }


@router.get("/suggestions")
async def list_suggestions(team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(AiSuggestion).where(AiSuggestion.team_id == team_id).order_by(AiSuggestion.created_at.desc()))
    return [_out(s) for s in r.scalars().all()]


@router.post("/suggestions", status_code=201)
async def create_suggestion(team_id: str, body: SuggestionCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    s = AiSuggestion(team_id=team_id, **body.model_dump())
    db.add(s)
    await db.commit()
    await db.refresh(s)
    return _out(s)


@router.delete("/suggestions/{suggestion_id}", status_code=204)
async def delete_suggestion(suggestion_id: str, team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(AiSuggestion).where(AiSuggestion.id == suggestion_id, AiSuggestion.team_id == team_id))
    s = r.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Öneri bulunamadı")
    await db.delete(s)
    await db.commit()
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/ai.py
git commit -m "feat: rewrite ai.py — PostgreSQL + team scoping"
```

---

## Chunk 3: Group 2 — Notifications & Activity

### Task 14: Create Notification + ActivityLog Models + Migration

**Files:**
- Create: `backend/app/models/notification.py`
- Create: `backend/app/models/activity_log.py`
- Modify: `backend/alembic/env.py`

- [ ] **Step 1: Create notification.py**

```python
# backend/app/models/notification.py
"""Notification — per-user, per-team notification."""
from sqlalchemy import String, Boolean, ForeignKey, Index, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Notification(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "notifications"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(50), default="info")  # info|warning|error|success|alert
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)

    __table_args__ = (
        Index("ix_notifications_team_id", "team_id"),
        Index("ix_notifications_user_id", "user_id"),
    )
```

- [ ] **Step 2: Create activity_log.py**

```python
# backend/app/models/activity_log.py
"""ActivityLog — audit trail for team actions."""
from sqlalchemy import String, ForeignKey, Index, JSON, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ActivityLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "activity_logs"

    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(200), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(100), nullable=True)
    entity_id: Mapped[str] = mapped_column(String(200), nullable=True)
    metadata_: Mapped[dict] = mapped_column("metadata", JSON, nullable=True)

    __table_args__ = (
        Index("ix_activity_logs_team_id", "team_id"),
    )
```

- [ ] **Step 3: Add Group 2 models to alembic/env.py**

```python
# Add after Group 1 imports:
from app.models import notification, activity_log
```

- [ ] **Step 4: Generate and run migration**

```bash
docker exec -it zenteam-backend bash
alembic revision --autogenerate -m "GROUP_2_notifications_activity"
alembic upgrade head
exit
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/notification.py backend/app/models/activity_log.py backend/alembic/ backend/alembic/env.py
git commit -m "feat: Group 2 models + migration — notifications and activity_logs"
```

---

### Task 15: Rewrite notifications.py

**Files:**
- Modify: `backend/app/api/v1/notifications.py`

- [ ] **Step 1: Replace notifications.py**

```python
# backend/app/api/v1/notifications.py
"""Notifications API — scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.notification import Notification

router = APIRouter()


class NotifCreate(BaseModel):
    message: str = Field(..., min_length=1)
    type: Optional[str] = "info"
    user_id: Optional[str] = None


def _out(n: Notification) -> dict:
    return {
        "id": n.id, "message": n.message, "type": n.type,
        "is_read": 1 if n.is_read else 0,
        "user_id": n.user_id, "team_id": n.team_id,
        "created_at": n.created_at.isoformat(),
    }


@router.get("")
async def list_notifications(
    team_id: str,
    unread_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(Notification).where(Notification.team_id == team_id)
    if unread_only:
        query = query.where(Notification.is_read == False)
    query = query.order_by(Notification.created_at.desc()).limit(50)
    r = await db.execute(query)
    return [_out(n) for n in r.scalars().all()]


@router.get("/unread-count")
async def unread_count(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(func.count())
        .select_from(Notification)
        .where(
            Notification.team_id == team_id,
            Notification.is_read == False
        )
    )
    return {"count": r.scalar() or 0}


@router.post("", status_code=201)
async def create_notification(
    team_id: str,
    body: NotifCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    n = Notification(team_id=team_id, **body.model_dump())
    db.add(n)
    await db.commit()
    await db.refresh(n)
    return _out(n)


@router.patch("/{notif_id}/read")
async def mark_read(
    notif_id: str,
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(Notification).where(Notification.id == notif_id, Notification.team_id == team_id)
    )
    n = r.scalar_one_or_none()
    if not n:
        raise HTTPException(404, "Bildirim bulunamadı")
    n.is_read = True
    await db.commit()
    return {"ok": True}


@router.post("/mark-all-read")
async def mark_all_read(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(
        update(Notification)
        .where(Notification.team_id == team_id, Notification.is_read == False)
        .values(is_read=True)
    )
    await db.commit()
    return {"ok": True}
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/notifications.py
git commit -m "feat: rewrite notifications.py — PostgreSQL + team scoping"
```

---

### Task 16: Rewrite activity.py

**Files:**
- Modify: `backend/app/api/v1/activity.py`

- [ ] **Step 1: Replace activity.py**

```python
# backend/app/api/v1/activity.py
"""Activity Log API — audit trail scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.activity_log import ActivityLog

router = APIRouter()


class ActivityCreate(BaseModel):
    model_config = {"populate_by_name": True}

    action: str = Field(..., min_length=1, max_length=200)
    entity_type: Optional[str] = None
    entity_id: Optional[str] = None
    metadata_: Optional[dict] = Field(None, alias="metadata")  # frontend sends "metadata"


def _out(a: ActivityLog) -> dict:
    return {
        "id": a.id, "action": a.action, "entity_type": a.entity_type,
        "entity_id": a.entity_id, "metadata": a.metadata_,
        "user_id": a.user_id, "team_id": a.team_id,
        "created_at": a.created_at.isoformat(),
    }


@router.get("")
async def list_activity(
    team_id: str,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(
        select(ActivityLog)
        .where(ActivityLog.team_id == team_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
    )
    return [_out(a) for a in r.scalars().all()]


@router.post("", status_code=201)
async def log_activity(
    team_id: str,
    body: ActivityCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    log = ActivityLog(
        team_id=team_id,
        user_id=current_user.id,
        action=body.action,
        entity_type=body.entity_type,
        entity_id=body.entity_id,
        metadata_=body.metadata_,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return _out(log)
```

- [ ] **Step 2: Commit**

```bash
git add backend/app/api/v1/activity.py
git commit -m "feat: rewrite activity.py — PostgreSQL + team scoping"
```

---

## Chunk 4: Frontend — Pass team_id to API Calls

### Task 17: Update Frontend API Client

All rewritten endpoints now require `?team_id=<id>` as a query parameter. The frontend needs to pass this.

**Files:**
- Read: `frontend/src/lib/api.ts` (understand current call patterns)
- Modify: `frontend/src/lib/api.ts`
- Modify: `frontend/src/lib/tasks-api.ts`

- [ ] **Step 1: Read current api.ts to understand the pattern**

Read `frontend/src/lib/api.ts` and identify how `tasksApi`, `columnsApi`, `workflowApi`, `dashboardApi`, `notificationsApi` are defined.

- [ ] **Step 2: Add team_id parameter to affected API methods**

For each affected API object, update methods to accept and pass `team_id`:

```typescript
// Pattern — add team_id to every call that hits a rewritten endpoint:
export const tasksApi = {
  getAll: (teamId: string) => api.get(`/tasks?team_id=${teamId}`),
  getOne: (id: string, teamId: string) => api.get(`/tasks/${id}?team_id=${teamId}`),
  create: (data: TaskCreate, teamId: string) => api.post(`/tasks?team_id=${teamId}`, data),
  update: (id: string, data: Partial<TaskCreate>, teamId: string) => api.put(`/tasks/${id}?team_id=${teamId}`, data),
  delete: (id: string, teamId: string) => api.delete(`/tasks/${id}?team_id=${teamId}`),
  move: (id: string, columnId: string, teamId: string) => api.patch(`/tasks/${id}/move?team_id=${teamId}`, { column_id: columnId }),
  stats: (teamId: string) => api.get(`/tasks/stats?team_id=${teamId}`),
}

export const columnsApi = {
  getAll: (teamId: string) => api.get(`/columns?team_id=${teamId}`),
  create: (data: { title: string; position?: number }, teamId: string) => api.post(`/columns?team_id=${teamId}`, data),
  update: (id: string, data: Partial<{ title: string; position: number }>, teamId: string) => api.put(`/columns/${id}?team_id=${teamId}`, data),
  delete: (id: string, teamId: string) => api.delete(`/columns/${id}?team_id=${teamId}`),
}

// Apply same pattern to: workflowApi, dashboardApi, notificationsApi, activityApi
```

- [ ] **Step 3: Find where team_id is stored in frontend state**

Search for where the current active team is stored (likely in React context, localStorage, or a Zustand store):

```bash
grep -r "team_id\|activeTeam\|currentTeam\|teamId" frontend/src --include="*.ts" --include="*.tsx" -l
```

- [ ] **Step 4: Pass team_id from state to API calls in each page**

For each page that uses the affected APIs (`tasks/page.tsx`, `workflow/page.tsx`, `dashboard/page.tsx`, etc.), update the API calls to pass the active `team_id`.

Example pattern for `tasks/page.tsx`:
```typescript
// Before:
tasks: tasksApi.getAll,

// After:
tasks: () => tasksApi.getAll(activeTeamId),
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/api.ts frontend/src/lib/tasks-api.ts
git add frontend/src/app/
git commit -m "feat: pass team_id to all rewritten API endpoints in frontend"
```

---

### Task 18: End-to-End Verification

- [ ] **Step 1: Restart Docker services**

```bash
docker-compose down && docker-compose up --build -d
```

- [ ] **Step 2: Verify backend starts without errors**

```bash
docker logs zenteam-backend --tail 30
```

Expected: no ImportError, no migration errors, "Uvicorn running on http://0.0.0.0:8000"

- [ ] **Step 3: Create a test team and verify default columns**

```bash
# Register a user, login, create a team, then check columns:
curl -s http://localhost:8000/api/columns?team_id=<NEW_TEAM_ID> \
  -H "Authorization: Bearer <TOKEN>" | python -m json.tool
```

Expected: 4 columns (Yapılacaklar, Devam Ediyor, İncelemede, Tamamlandı)

- [ ] **Step 4: Create a task and verify it's scoped**

```bash
curl -s -X POST http://localhost:8000/api/tasks?team_id=<TEAM_ID> \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"title": "Test görevi", "priority": "high"}' | python -m json.tool
```

Expected: task returned with correct `team_id`

- [ ] **Step 5: Verify data isolation — second team sees empty data**

Create a second team. Call `GET /api/tasks?team_id=<TEAM_2_ID>`. Expected: `[]`

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "chore: Group 1+2 migration complete — all endpoints on PostgreSQL"
```

---

## Summary

| Chunk | Tasks | What it delivers |
|-------|-------|-----------------|
| 1 | 1-6 | All new models + migration running in PostgreSQL |
| 2 | 7-13 | All Group 1 endpoints rewritten (tasks, columns, workflow, dashboard, risks, ai) |
| 3 | 14-16 | Group 2 endpoints rewritten (notifications, activity) |
| 4 | 17-18 | Frontend passes team_id + verified end-to-end |

After this plan: `teamai_data.json` is still present (used by Group 3 endpoints). Group 3 migration is a separate future plan.
