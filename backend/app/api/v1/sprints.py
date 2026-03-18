"""
Sprint Planning API
Agile sprint oluştur, backlog yönet, story point tahminleri, kanban board
"""
from typing import Optional, List
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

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
    sprint_id: Optional[int] = None
    assignee_id: Optional[str] = None
    labels: Optional[List[str]] = []
    column: str = Field("backlog")

class BacklogItemUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    description: Optional[str] = None
    story_points: Optional[int] = Field(None, ge=1, le=21)
    priority: Optional[str] = None
    sprint_id: Optional[int] = None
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
    """AI-based story point estimation."""
    text = (title + " " + (description or "")).lower()

    high_count = sum(1 for kw in COMPLEXITY_KEYWORDS["high"] if kw in text)
    medium_count = sum(1 for kw in COMPLEXITY_KEYWORDS["medium"] if kw in text)
    low_count = sum(1 for kw in COMPLEXITY_KEYWORDS["low"] if kw in text)

    if high_count >= 2:
        estimated = 13
        confidence = 0.7
        reasoning = "Birden fazla karmaşık anahtar kelime tespit edildi (refactor, migration, vb.)"
    elif high_count >= 1:
        estimated = 8
        confidence = 0.75
        reasoning = "Karmaşık bir görev olabilir — dikkatli planlama gerektirir."
    elif medium_count >= 2:
        estimated = 5
        confidence = 0.8
        reasoning = "Orta karmaşıklıkta bir görev, birden fazla bileşen içerebilir."
    elif medium_count >= 1:
        estimated = 3
        confidence = 0.85
        reasoning = "Standart geliştirme görevi."
    elif low_count >= 1:
        estimated = 1
        confidence = 0.9
        reasoning = "Basit düzeltme veya küçük değişiklik."
    else:
        estimated = 3
        confidence = 0.6
        reasoning = "Yeterli bağlam yok — varsayılan tahmin."

    return {
        "estimated_points": estimated,
        "confidence": confidence,
        "reasoning": reasoning,
        "alternatives": [p for p in FIBONACCI_POINTS if abs(p - estimated) <= estimated],
    }


# ── Sprint Routes ───────────────────────────────────────────────

@router.get("")
async def list_sprints(team_id: Optional[str] = None):
    """List all sprints."""
    sprints = get_table("sprints")
    if team_id:
        sprints = [s for s in sprints if s.get("team_id") == team_id]
    return sorted(sprints, key=lambda s: s.get("start_date", ""), reverse=True)


@router.get("/{sprint_id}")
async def get_sprint(sprint_id: str):
    """Get sprint details with backlog items."""
    sprints = get_table("sprints")
    idx = find_index(sprints, sprint_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Sprint bulunamadı.")

    sprint = sprints[idx]
    backlog = get_table("backlog_items")
    sprint_items = [b for b in backlog if b.get("sprint_id") == sprint.get("id")]

    # Calculate stats
    total_points = sum(b.get("story_points", 0) for b in sprint_items)
    completed_points = sum(
        b.get("story_points", 0) for b in sprint_items if b.get("column") == "done"
    )

    return {
        **sprint,
        "items": sprint_items,
        "total_points": total_points,
        "completed_points": completed_points,
        "items_count": len(sprint_items),
        "progress": round((completed_points / total_points * 100) if total_points > 0 else 0, 1),
    }


@router.post("", status_code=201)
async def create_sprint(body: SprintCreate):
    """Create a new sprint."""
    sprints = get_table("sprints")

    new_sprint = {
        "id": get_next_id("sprints"),
        "name": body.name,
        "goal": body.goal or "",
        "start_date": body.start_date,
        "end_date": body.end_date,
        "team_id": body.team_id,
        "status": "planning",  # planning, active, completed
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    sprints.append(new_sprint)
    save_data()
    return new_sprint


@router.put("/{sprint_id}")
async def update_sprint(sprint_id: str, body: SprintUpdate):
    """Update sprint details."""
    sprints = get_table("sprints")
    idx = find_index(sprints, sprint_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Sprint bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    sprints[idx] = {**sprints[idx], **updates}
    save_data()
    return sprints[idx]


@router.delete("/{sprint_id}")
async def delete_sprint(sprint_id: str):
    """Delete a sprint."""
    sprints = get_table("sprints")
    idx = find_index(sprints, sprint_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Sprint bulunamadı.")

    sprints.pop(idx)
    save_data()
    return {"success": True, "message": "Sprint silindi."}


# ── Backlog Item Routes ─────────────────────────────────────────

@router.get("/backlog/items")
async def list_backlog_items(sprint_id: Optional[int] = None, column: Optional[str] = None):
    """List backlog items, optionally filtered by sprint or column."""
    items = get_table("backlog_items")

    if sprint_id is not None:
        items = [b for b in items if b.get("sprint_id") == sprint_id]
    if column:
        items = [b for b in items if b.get("column") == column]

    return sorted(items, key=lambda b: (
        {"urgent": 0, "high": 1, "medium": 2, "low": 3}.get(b.get("priority", "medium"), 2),
        -(b.get("story_points", 0))
    ))


@router.post("/backlog/items", status_code=201)
async def create_backlog_item(body: BacklogItemCreate):
    """Create a new backlog item."""
    items = get_table("backlog_items")

    new_item = {
        "id": get_next_id("backlog_items"),
        "title": body.title,
        "description": body.description or "",
        "story_points": body.story_points,
        "priority": body.priority,
        "sprint_id": body.sprint_id,
        "assignee_id": body.assignee_id,
        "labels": body.labels or [],
        "column": body.column,  # backlog, todo, in_progress, in_review, done
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    items.append(new_item)
    save_data()
    return new_item


@router.put("/backlog/items/{item_id}")
async def update_backlog_item(item_id: str, body: BacklogItemUpdate):
    """Update a backlog item (including moving between columns)."""
    items = get_table("backlog_items")
    idx = find_index(items, item_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Backlog item bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    items[idx] = {**items[idx], **updates}
    save_data()
    return items[idx]


@router.delete("/backlog/items/{item_id}")
async def delete_backlog_item(item_id: str):
    """Delete a backlog item."""
    items = get_table("backlog_items")
    idx = find_index(items, item_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Backlog item bulunamadı.")

    items.pop(idx)
    save_data()
    return {"success": True, "message": "Backlog item silindi."}


@router.patch("/backlog/items/{item_id}/move")
async def move_backlog_item(item_id: str, column: str):
    """Move a backlog item to a different column (Kanban)."""
    valid_columns = ["backlog", "todo", "in_progress", "in_review", "done"]
    if column not in valid_columns:
        raise HTTPException(status_code=400, detail=f"Geçersiz kolon. Geçerli: {valid_columns}")

    items = get_table("backlog_items")
    idx = find_index(items, item_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Backlog item bulunamadı.")

    items[idx]["column"] = column
    items[idx]["updated_at"] = datetime.now(timezone.utc).isoformat()
    save_data()
    return items[idx]


# ── AI Estimation ───────────────────────────────────────────────

@router.post("/estimate")
async def estimate_story_points(title: str, description: Optional[str] = None):
    """AI-powered story point estimation."""
    return _ai_estimate_points(title, description or "")


@router.get("/velocity")
async def get_velocity(team_id: Optional[str] = None, last_n: int = 5):
    """Calculate team velocity over last N sprints."""
    sprints = get_table("sprints")
    backlog = get_table("backlog_items")

    completed_sprints = [s for s in sprints if s.get("status") == "completed"]
    if team_id:
        completed_sprints = [s for s in completed_sprints if s.get("team_id") == team_id]

    completed_sprints.sort(key=lambda s: s.get("end_date", ""), reverse=True)
    recent = completed_sprints[:last_n]

    velocities = []
    for sprint in recent:
        sprint_items = [b for b in backlog if b.get("sprint_id") == sprint.get("id") and b.get("column") == "done"]
        points = sum(b.get("story_points", 0) for b in sprint_items)
        velocities.append({
            "sprint_name": sprint.get("name"),
            "completed_points": points,
            "sprint_id": sprint.get("id"),
        })

    avg_velocity = round(sum(v["completed_points"] for v in velocities) / len(velocities), 1) if velocities else 0

    return {
        "average_velocity": avg_velocity,
        "sprints": velocities,
        "trend": "up" if len(velocities) >= 2 and velocities[0]["completed_points"] > velocities[-1]["completed_points"] else "stable",
    }
