"""
Sprint Planning API — PostgreSQL backed
Agile sprint oluştur, backlog yönet, story point tahminleri, kanban board
"""
from typing import Optional, List
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.sprint import Sprint, SprintBacklogItem

router = APIRouter()


# ── Pydantic Models ─────────────────────────────────────────────

class SprintCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    goal: Optional[str] = None
    start_date: str
    end_date: str
    team_id: Optional[str] = None

class SprintUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    goal: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: Optional[str] = None

class BacklogItemCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    description: Optional[str] = None
    story_points: Optional[int] = Field(None, ge=1, le=21)
    priority: str = Field("medium")
    sprint_id: Optional[str] = None
    assignee_id: Optional[str] = None
    labels: Optional[List[str]] = []
    column: str = Field("backlog")
    team_id: Optional[str] = None

class BacklogItemUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    description: Optional[str] = None
    story_points: Optional[int] = Field(None, ge=1, le=21)
    priority: Optional[str] = None
    sprint_id: Optional[str] = None
    assignee_id: Optional[str] = None
    labels: Optional[List[str]] = None
    column: Optional[str] = None


# ── Fibonacci story points for AI estimation ────────────────────

FIBONACCI_POINTS = [1, 2, 3, 5, 8, 13, 21]

COMPLEXITY_KEYWORDS = {
    "high": ["refactor", "migration", "entegrasyon", "güvenlik", "security", "authentication",
             "database", "altyapı", "infrastructure", "yeniden yaz", "rewrite"],
    "medium": ["ekleme", "add", "güncelleme", "update", "api", "endpoint", "sayfa", "page",
               "component", "bileşen", "form", "filtre", "filter"],
    "low": ["düzeltme", "fix", "bug", "typo", "renk", "color", "text", "metin", "padding",
            "margin", "label", "ikon", "icon", "yorum", "comment"],
}


def _ai_estimate_points(title: str, description: str = "") -> dict:
    text = (title + " " + (description or "")).lower()
    high_count = sum(1 for kw in COMPLEXITY_KEYWORDS["high"] if kw in text)
    medium_count = sum(1 for kw in COMPLEXITY_KEYWORDS["medium"] if kw in text)
    low_count = sum(1 for kw in COMPLEXITY_KEYWORDS["low"] if kw in text)

    if high_count >= 2:
        estimated, confidence, reasoning = 13, 0.7, "Birden fazla karmaşık anahtar kelime tespit edildi."
    elif high_count >= 1:
        estimated, confidence, reasoning = 8, 0.75, "Karmaşık bir görev — dikkatli planlama gerektirir."
    elif medium_count >= 2:
        estimated, confidence, reasoning = 5, 0.8, "Orta karmaşıklıkta görev."
    elif medium_count >= 1:
        estimated, confidence, reasoning = 3, 0.85, "Standart geliştirme görevi."
    elif low_count >= 1:
        estimated, confidence, reasoning = 1, 0.9, "Basit düzeltme."
    else:
        estimated, confidence, reasoning = 3, 0.6, "Yeterli bağlam yok — varsayılan tahmin."

    return {
        "estimated_points": estimated,
        "confidence": confidence,
        "reasoning": reasoning,
        "alternatives": [p for p in FIBONACCI_POINTS if abs(p - estimated) <= estimated],
    }


def _sprint_to_dict(s: Sprint) -> dict:
    return {
        "id": s.id,
        "team_id": s.team_id,
        "name": s.name,
        "goal": s.goal or "",
        "start_date": s.start_date,
        "end_date": s.end_date,
        "status": s.status,
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "updated_at": s.updated_at.isoformat() if s.updated_at else None,
    }


def _item_to_dict(b: SprintBacklogItem) -> dict:
    return {
        "id": b.id,
        "sprint_id": b.sprint_id,
        "team_id": b.team_id,
        "title": b.title,
        "description": b.description or "",
        "story_points": b.story_points,
        "priority": b.priority,
        "assignee_id": b.assignee_id,
        "labels": b.labels or [],
        "column": b.column,
        "created_at": b.created_at.isoformat() if b.created_at else None,
        "updated_at": b.updated_at.isoformat() if b.updated_at else None,
    }


# ── Sprint Routes ───────────────────────────────────────────────

@router.get("")
async def list_sprints(
    team_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Sprint)
    if team_id:
        q = q.where(Sprint.team_id == team_id)
    q = q.order_by(Sprint.start_date.desc())
    result = await db.execute(q)
    return [_sprint_to_dict(s) for s in result.scalars().all()]


@router.get("/velocity")
async def get_velocity(
    team_id: Optional[str] = None,
    last_n: int = 5,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Sprint).where(Sprint.status == "completed")
    if team_id:
        q = q.where(Sprint.team_id == team_id)
    q = q.order_by(Sprint.end_date.desc()).limit(last_n)
    result = await db.execute(q)
    sprints = result.scalars().all()

    velocities = []
    for sprint in sprints:
        items_q = select(func.sum(SprintBacklogItem.story_points)).where(
            SprintBacklogItem.sprint_id == sprint.id,
            SprintBacklogItem.column == "done",
        )
        pts_result = await db.execute(items_q)
        pts = pts_result.scalar() or 0
        velocities.append({
            "sprint_name": sprint.name,
            "completed_points": pts,
            "sprint_id": sprint.id,
        })

    avg_velocity = round(sum(v["completed_points"] for v in velocities) / len(velocities), 1) if velocities else 0
    trend = "up" if len(velocities) >= 2 and velocities[0]["completed_points"] > velocities[-1]["completed_points"] else "stable"
    return {"average_velocity": avg_velocity, "sprints": velocities, "trend": trend}


@router.get("/{sprint_id}")
async def get_sprint(
    sprint_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Sprint).where(Sprint.id == sprint_id))
    sprint = result.scalar_one_or_none()
    if not sprint:
        raise HTTPException(status_code=404, detail="Sprint bulunamadı.")

    items_result = await db.execute(
        select(SprintBacklogItem).where(SprintBacklogItem.sprint_id == sprint_id)
    )
    items = [_item_to_dict(i) for i in items_result.scalars().all()]

    total_points = sum(i.get("story_points") or 0 for i in items)
    completed_points = sum(i.get("story_points") or 0 for i in items if i.get("column") == "done")

    return {
        **_sprint_to_dict(sprint),
        "items": items,
        "total_points": total_points,
        "completed_points": completed_points,
        "items_count": len(items),
        "progress": round((completed_points / total_points * 100) if total_points > 0 else 0, 1),
    }


@router.post("", status_code=201)
async def create_sprint(
    body: SprintCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    sprint = Sprint(
        id=str(uuid4()),
        team_id=body.team_id,
        name=body.name,
        goal=body.goal or "",
        start_date=body.start_date,
        end_date=body.end_date,
        status="planning",
    )
    db.add(sprint)
    await db.flush()
    await db.refresh(sprint)
    return _sprint_to_dict(sprint)


@router.put("/{sprint_id}")
async def update_sprint(
    sprint_id: str,
    body: SprintUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Sprint).where(Sprint.id == sprint_id))
    sprint = result.scalar_one_or_none()
    if not sprint:
        raise HTTPException(status_code=404, detail="Sprint bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(sprint, k, v)
    db.add(sprint)
    await db.flush()
    await db.refresh(sprint)
    return _sprint_to_dict(sprint)


@router.delete("/{sprint_id}")
async def delete_sprint(
    sprint_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Sprint).where(Sprint.id == sprint_id))
    sprint = result.scalar_one_or_none()
    if not sprint:
        raise HTTPException(status_code=404, detail="Sprint bulunamadı.")
    await db.delete(sprint)
    return {"success": True, "message": "Sprint silindi."}


# ── Backlog Item Routes ─────────────────────────────────────────

@router.get("/backlog/items")
async def list_backlog_items(
    sprint_id: Optional[str] = None,
    column: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(SprintBacklogItem)
    if sprint_id is not None:
        q = q.where(SprintBacklogItem.sprint_id == sprint_id)
    if column:
        q = q.where(SprintBacklogItem.column == column)
    result = await db.execute(q)
    items = [_item_to_dict(i) for i in result.scalars().all()]

    priority_order = {"urgent": 0, "high": 1, "medium": 2, "low": 3}
    items.sort(key=lambda b: (priority_order.get(b.get("priority", "medium"), 2), -(b.get("story_points") or 0)))
    return items


@router.post("/backlog/items", status_code=201)
async def create_backlog_item(
    body: BacklogItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    item = SprintBacklogItem(
        id=str(uuid4()),
        sprint_id=body.sprint_id,
        team_id=body.team_id,
        title=body.title,
        description=body.description or "",
        story_points=body.story_points,
        priority=body.priority,
        assignee_id=body.assignee_id,
        labels=body.labels or [],
        column=body.column,
    )
    db.add(item)
    await db.flush()
    await db.refresh(item)
    return _item_to_dict(item)


@router.put("/backlog/items/{item_id}")
async def update_backlog_item(
    item_id: str,
    body: BacklogItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SprintBacklogItem).where(SprintBacklogItem.id == item_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Backlog item bulunamadı.")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    db.add(item)
    await db.flush()
    await db.refresh(item)
    return _item_to_dict(item)


@router.delete("/backlog/items/{item_id}")
async def delete_backlog_item(
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SprintBacklogItem).where(SprintBacklogItem.id == item_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Backlog item bulunamadı.")
    await db.delete(item)
    return {"success": True, "message": "Backlog item silindi."}


@router.patch("/backlog/items/{item_id}/move")
async def move_backlog_item(
    item_id: str,
    column: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    valid_columns = ["backlog", "todo", "in_progress", "in_review", "done"]
    if column not in valid_columns:
        raise HTTPException(status_code=400, detail=f"Geçersiz kolon. Geçerli: {valid_columns}")

    result = await db.execute(select(SprintBacklogItem).where(SprintBacklogItem.id == item_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Backlog item bulunamadı.")

    item.column = column
    db.add(item)
    await db.flush()
    await db.refresh(item)
    return _item_to_dict(item)


# ── AI Estimation ───────────────────────────────────────────────

@router.post("/estimate")
async def estimate_story_points(
    title: str,
    description: Optional[str] = None,
    current_user: User = Depends(get_current_user),
):
    return _ai_estimate_points(title, description or "")
