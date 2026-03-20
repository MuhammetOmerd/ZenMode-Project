"""
Health API — migrated to PostgreSQL via SQLAlchemy 2.0 async ORM.
"""
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task
from app.models.column import Column
from app.models.department import Department
from app.models.ai_suggestion import AiSuggestion

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class DepartmentCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    score: Optional[int] = Field(0, ge=0, le=100)
    bar_color: Optional[str] = "bg-zinc-900"
    position: Optional[int] = 0


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    score: Optional[int] = Field(None, ge=0, le=100)
    bar_color: Optional[str] = None
    position: Optional[int] = None


# ── Routes ───────────────────────────────────────────────────────

@router.get("/stats", status_code=status.HTTP_200_OK)
async def health_stats(
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
) -> List[dict]:
    """Compute team health stats dynamically from Task data."""
    # Fetch all tasks for the team
    tasks_r = await db.execute(select(Task).where(Task.team_id == team_id))
    tasks = tasks_r.scalars().all()
    total = len(tasks)

    # Fetch columns to identify done / in-progress buckets
    cols_r = await db.execute(select(Column).where(Column.team_id == team_id))
    cols = cols_r.scalars().all()

    done_col_ids = {
        c.id for c in cols
        if "tamamlan" in c.title.lower()
        or "done" in c.title.lower()
        or "bitti" in c.title.lower()
    }
    inprog_col_ids = {
        c.id for c in cols
        if "devam" in c.title.lower()
        or "progress" in c.title.lower()
        or "yapılıyor" in c.title.lower()
    }

    done = sum(1 for t in tasks if t.column_id in done_col_ids)
    in_progress = sum(1 for t in tasks if t.column_id in inprog_col_ids)
    pct = round(done / total * 100) if total > 0 else 0

    return [
        {
            "title": "Toplam Görev",
            "value": total,
            "sub_text": "",
            "trend": "stable",
        },
        {
            "title": "Tamamlanan",
            "value": done,
            "sub_text": f"%{pct}",
            "trend": "up" if done > 0 else "stable",
        },
        {
            "title": "Devam Eden",
            "value": in_progress,
            "sub_text": "",
            "trend": "stable",
        },
    ]


@router.get("/departments", status_code=status.HTTP_200_OK)
async def list_departments(
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
) -> List[dict]:
    """Return all departments for the team ordered by position."""
    result = await db.execute(
        select(Department)
        .where(Department.team_id == team_id)
        .order_by(Department.position)
    )
    departments = result.scalars().all()

    return [
        {
            "id": d.id,
            "team_id": d.team_id,
            "name": d.name,
            "score": d.score,
            "bar_color": d.bar_color,
            "position": d.position,
        }
        for d in departments
    ]


@router.get("/roi", status_code=status.HTTP_200_OK)
async def roi_items(
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
) -> List:
    """ROI items — not yet implemented; returns empty list."""
    return []


@router.get("/bottleneck-map", status_code=status.HTTP_200_OK)
async def bottleneck_map(
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
) -> List:
    """Bottleneck map nodes — not yet implemented; returns empty list."""
    return []


@router.get("/ai-insight", status_code=status.HTTP_200_OK)
async def ai_insight(
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Return the most recent AI suggestion for the team."""
    result = await db.execute(
        select(AiSuggestion)
        .where(AiSuggestion.team_id == team_id)
        .order_by(AiSuggestion.created_at.desc())
        .limit(1)
    )
    suggestion = result.scalars().first()

    if suggestion is None:
        return {"description": ""}

    return {
        "id": suggestion.id,
        "title": suggestion.title,
        "description": suggestion.description or "",
        "impact": suggestion.impact,
        "recommendation": suggestion.recommendation,
    }


@router.post("/departments", status_code=status.HTTP_201_CREATED)
async def create_department(
    body: DepartmentCreate,
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Create a new department for the team."""
    # Determine next position
    result = await db.execute(
        select(Department)
        .where(Department.team_id == team_id)
        .order_by(Department.position.desc())
        .limit(1)
    )
    last = result.scalars().first()
    next_position = (last.position + 1) if last is not None else 0

    dept = Department(
        team_id=team_id,
        name=body.name,
        score=body.score if body.score is not None else 0,
        bar_color=body.bar_color or "bg-zinc-900",
        position=body.position if body.position is not None else next_position,
    )
    db.add(dept)
    await db.commit()
    await db.refresh(dept)

    return {
        "id": dept.id,
        "team_id": dept.team_id,
        "name": dept.name,
        "score": dept.score,
        "bar_color": dept.bar_color,
        "position": dept.position,
    }


@router.put("/departments/{dept_id}", status_code=status.HTTP_200_OK)
async def update_department(
    dept_id: str,
    body: DepartmentUpdate,
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Update a department — team_id ownership is verified."""
    result = await db.execute(
        select(Department).where(
            Department.id == dept_id,
            Department.team_id == team_id,
        )
    )
    dept = result.scalars().first()

    if dept is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Departman bulunamadı.",
        )

    updates = body.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(dept, field, value)

    await db.commit()
    await db.refresh(dept)

    return {
        "id": dept.id,
        "team_id": dept.team_id,
        "name": dept.name,
        "score": dept.score,
        "bar_color": dept.bar_color,
        "position": dept.position,
    }


@router.delete("/departments/{dept_id}", status_code=status.HTTP_200_OK)
async def delete_department(
    dept_id: str,
    team_id: str = Query(..., description="Team UUID"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Delete a department — team_id ownership is verified."""
    result = await db.execute(
        select(Department).where(
            Department.id == dept_id,
            Department.team_id == team_id,
        )
    )
    dept = result.scalars().first()

    if dept is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Departman bulunamadı.",
        )

    await db.delete(dept)
    await db.commit()

    return {"success": True, "message": "Departman silindi."}
