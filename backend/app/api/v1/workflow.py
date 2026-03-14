"""
Workflow API — migrated from teamai-server/routes/workflow.js
"""
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, save_data, find_index

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class NodeCreate(BaseModel):
    id: str = Field(..., min_length=1, max_length=100)
    name: str = Field(..., min_length=1, max_length=200)
    phase: Optional[int] = 1
    phase_label: Optional[str] = None
    team: Optional[str] = None
    progress: Optional[int] = Field(0, ge=0, le=100)
    status: Optional[str] = "pending"
    position_x: Optional[float] = 0
    position_y: Optional[float] = 0
    note: Optional[str] = None


class NodeUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    phase: Optional[int] = None
    phase_label: Optional[str] = None
    team: Optional[str] = None
    progress: Optional[int] = Field(None, ge=0, le=100)
    status: Optional[str] = None
    position_x: Optional[float] = None
    position_y: Optional[float] = None
    note: Optional[str] = None


class DependencyCreate(BaseModel):
    from_node_id: str
    to_node_id: str
    stroke_color: Optional[str] = "#3b82f6"
    is_dashed: Optional[bool] = False
    path_data: Optional[str] = None


# ── Routes ───────────────────────────────────────────────────────

@router.get("/nodes")
async def list_nodes():
    nodes = get_table("workflow_nodes")
    return sorted(
        list(nodes),
        key=lambda n: (n.get("phase", 0), n.get("position_x", 0)),
    )


@router.get("/dependencies")
async def list_dependencies():
    return get_table("workflow_dependencies")


@router.get("/bottlenecks")
async def list_bottlenecks():
    return get_table("bottlenecks")


@router.get("/stats")
async def workflow_stats():
    return get_table("workflow_stats")


@router.get("/velocity")
async def project_velocity():
    velocity = get_table("project_velocity")
    return sorted(list(velocity), key=lambda v: v.get("position", 0))


@router.get("/ai-insights")
async def ai_insights():
    insights = [i for i in get_table("ai_insights") if i.get("context") == "workflow"]
    return sorted(insights, key=lambda i: i.get("created_at", ""), reverse=True)


@router.get("/ai-suggestions")
async def ai_suggestions():
    return [s for s in get_table("ai_suggestions") if s.get("context") == "workflow"]


@router.post("/nodes", status_code=201)
async def create_node(body: NodeCreate):
    nodes = get_table("workflow_nodes")

    if any(n["id"] == body.id for n in nodes):
        raise HTTPException(status_code=409, detail=f"'{body.id}' ID'sine sahip node zaten mevcut.")

    if body.status and body.status not in ("pending", "in-progress", "completed", "blocked"):
        raise HTTPException(status_code=400, detail=f"Geçersiz status: '{body.status}'")

    new_node = {
        "id": body.id,
        "name": body.name,
        "phase": body.phase or 1,
        "phase_label": body.phase_label,
        "team": body.team,
        "progress": body.progress or 0,
        "status": body.status or "pending",
        "position_x": body.position_x or 0,
        "position_y": body.position_y or 0,
        "note": body.note,
    }

    nodes.append(new_node)
    save_data()
    return new_node


@router.put("/nodes/{node_id}")
async def update_node(node_id: str, body: NodeUpdate):
    nodes = get_table("workflow_nodes")
    idx = find_index(nodes, node_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Workflow node bulunamadı.")

    if body.status is not None and body.status not in ("pending", "in-progress", "completed", "blocked"):
        raise HTTPException(status_code=400, detail=f"Geçersiz status: '{body.status}'")

    updates = body.model_dump(exclude_unset=True)
    nodes[idx] = {**nodes[idx], **updates}
    save_data()
    return nodes[idx]


@router.delete("/nodes/{node_id}")
async def delete_node(node_id: str):
    nodes = get_table("workflow_nodes")
    idx = find_index(nodes, node_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Workflow node bulunamadı.")

    # Delete related dependencies
    deps = get_table("workflow_dependencies")
    remaining = [d for d in deps if d.get("from_node_id") != node_id and d.get("to_node_id") != node_id]
    deps.clear()
    deps.extend(remaining)

    nodes.pop(idx)
    save_data()
    return {"success": True, "message": "Node ve ilişkili bağımlılıklar silindi."}


@router.post("/dependencies", status_code=201)
async def create_dependency(body: DependencyCreate):
    nodes = get_table("workflow_nodes")
    deps = get_table("workflow_dependencies")

    if not any(n["id"] == body.from_node_id for n in nodes):
        raise HTTPException(status_code=400, detail=f"Kaynak node bulunamadı: '{body.from_node_id}'")
    if not any(n["id"] == body.to_node_id for n in nodes):
        raise HTTPException(status_code=400, detail=f"Hedef node bulunamadı: '{body.to_node_id}'")

    if any(d.get("from_node_id") == body.from_node_id and d.get("to_node_id") == body.to_node_id for d in deps):
        raise HTTPException(status_code=409, detail="Bu bağımlılık zaten mevcut.")

    max_id = max((d["id"] for d in deps if isinstance(d.get("id"), (int, float))), default=0)

    new_dep = {
        "id": int(max_id) + 1,
        "from_node_id": body.from_node_id,
        "to_node_id": body.to_node_id,
        "stroke_color": body.stroke_color or "#3b82f6",
        "is_dashed": 1 if body.is_dashed else 0,
        "path_data": body.path_data,
    }

    deps.append(new_dep)
    save_data()
    return new_dep


@router.delete("/dependencies/{dep_id}")
async def delete_dependency(dep_id: str):
    deps = get_table("workflow_dependencies")
    idx = find_index(deps, dep_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Bağımlılık bulunamadı.")
    deps.pop(idx)
    save_data()
    return {"success": True, "message": "Bağımlılık silindi."}
