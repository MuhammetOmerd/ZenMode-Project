"""
Health API — migrated from teamai-server/routes/health.js
"""
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class DepartmentCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    score: Optional[int] = Field(0, ge=0, le=100)
    bar_color: Optional[str] = "bg-zinc-900"


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    score: Optional[int] = Field(None, ge=0, le=100)
    bar_color: Optional[str] = None


# ── Routes ───────────────────────────────────────────────────────

@router.get("/stats")
async def health_stats():
    return get_table("health_stats")


@router.get("/departments")
async def list_departments():
    return sorted(get_table("departments"), key=lambda d: d.get("position", 0))


@router.get("/roi")
async def roi_items():
    return get_table("roi_items")


@router.get("/bottleneck-map")
async def bottleneck_map():
    return get_table("bottleneck_map_nodes")


@router.get("/ai-insight")
async def ai_insight():
    insights = [i for i in get_table("ai_insights") if i.get("context") == "health"]
    insights.sort(key=lambda i: i.get("created_at", ""), reverse=True)
    return insights[0] if insights else {"description": ""}


@router.post("/departments", status_code=201)
async def create_department(body: DepartmentCreate):
    departments = get_table("departments")
    max_pos = max((d.get("position", 0) for d in departments), default=-1)

    new_dept = {
        "id": get_next_id("departments"),
        "name": body.name,
        "score": body.score or 0,
        "bar_color": body.bar_color or "bg-zinc-900",
        "position": max_pos + 1,
    }

    departments.append(new_dept)
    save_data()
    return new_dept


@router.put("/departments/{dept_id}")
async def update_department(dept_id: str, body: DepartmentUpdate):
    departments = get_table("departments")
    idx = find_index(departments, dept_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Departman bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    departments[idx] = {**departments[idx], **updates}
    save_data()
    return departments[idx]


@router.delete("/departments/{dept_id}")
async def delete_department(dept_id: str):
    departments = get_table("departments")
    idx = find_index(departments, dept_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Departman bulunamadı.")

    departments.pop(idx)
    save_data()
    return {"success": True, "message": "Departman silindi."}
