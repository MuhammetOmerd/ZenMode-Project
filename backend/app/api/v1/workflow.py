# backend/app/api/v1/workflow.py
"""Workflow API — nodes, dependencies, bottlenecks scoped to a team."""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.api.dependencies import require_team_member
from app.models.team import TeamMember
from app.models.workflow_node import WorkflowNode
from app.services.event_publisher import publish_event
from app.models.workflow_dependency import WorkflowDependency
from app.models.bottleneck import Bottleneck
from app.models.project_velocity import ProjectVelocity
from app.models.ai_suggestion import AiSuggestion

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


class WorkflowNodeOut(BaseModel):
    id: str
    name: str
    department_name: Optional[str] = None
    progress: int
    status: str
    x: float
    y: float
    team_id: str


class WorkflowDepOut(BaseModel):
    id: str
    source_id: str
    target_id: str
    team_id: str


class BottleneckOut(BaseModel):
    id: str
    name: str
    severity: str
    delay_days: int
    assigned_to: Optional[str] = None
    team_id: str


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

@router.get("/nodes", response_model=List[WorkflowNodeOut])
async def list_nodes(team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowNode).where(WorkflowNode.team_id == team_id))
    return [_node_out(n) for n in r.scalars().all()]


@router.post("/nodes", status_code=201, response_model=WorkflowNodeOut)
async def create_node(team_id: str, body: NodeCreate, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    node = WorkflowNode(team_id=team_id, **body.model_dump())
    db.add(node)
    await db.commit()
    await db.refresh(node)
    await publish_event(team_id, "workflow.node.created", _node_out(node), user_id=current_user.id)
    return _node_out(node)


@router.put("/nodes/{node_id}", response_model=WorkflowNodeOut)
async def update_node(node_id: str, team_id: str, body: NodeUpdate, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowNode).where(WorkflowNode.id == node_id, WorkflowNode.team_id == team_id))
    node = r.scalar_one_or_none()
    if not node:
        raise HTTPException(404, "Node bulunamadı")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(node, k, v)
    await db.commit()
    await db.refresh(node)
    await publish_event(team_id, "workflow.node.updated", _node_out(node), user_id=current_user.id)
    return _node_out(node)


@router.delete("/nodes/{node_id}", status_code=204)
async def delete_node(node_id: str, team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowNode).where(WorkflowNode.id == node_id, WorkflowNode.team_id == team_id))
    node = r.scalar_one_or_none()
    if not node:
        raise HTTPException(404, "Node bulunamadı")
    await db.delete(node)
    await db.commit()
    await publish_event(team_id, "workflow.node.deleted", {"node_id": node_id}, user_id=current_user.id)


# ── Dependencies ──────────────────────────────────────────────────

@router.get("/dependencies", response_model=List[WorkflowDepOut])
async def list_deps(team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowDependency).where(WorkflowDependency.team_id == team_id))
    return [_dep_out(d) for d in r.scalars().all()]


@router.post("/dependencies", status_code=201, response_model=WorkflowDepOut)
async def create_dep(team_id: str, body: DepCreate, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    dep = WorkflowDependency(team_id=team_id, source_id=body.source_id, target_id=body.target_id)
    db.add(dep)
    await db.commit()
    await db.refresh(dep)
    await publish_event(team_id, "workflow.dependency.created", _dep_out(dep), user_id=current_user.id)
    return _dep_out(dep)


@router.delete("/dependencies/{dep_id}", status_code=204)
async def delete_dep(dep_id: str, team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(WorkflowDependency).where(WorkflowDependency.id == dep_id, WorkflowDependency.team_id == team_id))
    dep = r.scalar_one_or_none()
    if not dep:
        raise HTTPException(404, "Bağımlılık bulunamadı")
    await db.delete(dep)
    await db.commit()
    await publish_event(team_id, "workflow.dependency.deleted", {"dep_id": dep_id}, user_id=current_user.id)


# ── Bottlenecks ───────────────────────────────────────────────────

@router.get("/bottlenecks", response_model=List[BottleneckOut])
async def list_bottlenecks(team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(Bottleneck).where(Bottleneck.team_id == team_id))
    return [_bn_out(b) for b in r.scalars().all()]


@router.post("/bottlenecks", status_code=201, response_model=BottleneckOut)
async def create_bottleneck(team_id: str, body: BottleneckCreate, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    bn = Bottleneck(team_id=team_id, **body.model_dump())
    db.add(bn)
    await db.commit()
    await db.refresh(bn)
    return _bn_out(bn)


@router.delete("/bottlenecks/{bn_id}", status_code=204)
async def delete_bottleneck(bn_id: str, team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(Bottleneck).where(Bottleneck.id == bn_id, Bottleneck.team_id == team_id))
    bn = r.scalar_one_or_none()
    if not bn:
        raise HTTPException(404, "Darboğaz bulunamadı")
    await db.delete(bn)
    await db.commit()


# ── Stats ─────────────────────────────────────────────────────────

@router.get("/stats")
async def workflow_stats(team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    """Return summary stat cards for the workflow dashboard."""
    node_count = (await db.execute(select(func.count(WorkflowNode.id)).where(WorkflowNode.team_id == team_id))).scalar() or 0
    dep_count = (await db.execute(select(func.count(WorkflowDependency.id)).where(WorkflowDependency.team_id == team_id))).scalar() or 0
    bn_count = (await db.execute(select(func.count(Bottleneck.id)).where(Bottleneck.team_id == team_id))).scalar() or 0
    at_risk = (await db.execute(
        select(func.count(WorkflowNode.id)).where(
            WorkflowNode.team_id == team_id,
            WorkflowNode.status.in_(["at_risk", "blocked"]),
        )
    )).scalar() or 0
    return [
        {"key": "nodes",       "label": "Toplam Node",    "value": node_count, "sub_text": "Aktif iş akışı",       "sub_color": "text-blue-500"},
        {"key": "deps",        "label": "Bağımlılıklar",  "value": dep_count,  "sub_text": "Bağlantı sayısı",      "sub_color": "text-slate-500"},
        {"key": "bottlenecks", "label": "Darboğazlar",    "value": bn_count,   "sub_text": "İzleniyor",            "sub_color": "text-amber-500"},
        {"key": "at_risk",     "label": "Risk Altında",   "value": at_risk,    "sub_text": "Dikkat gerektiren",    "sub_color": "text-red-500"},
    ]


# ── Velocity ──────────────────────────────────────────────────────

@router.get("/velocity")
async def workflow_velocity(team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    """Return project velocity data for the team."""
    r = await db.execute(
        select(ProjectVelocity)
        .where(ProjectVelocity.team_id == team_id)
        .order_by(ProjectVelocity.created_at)
    )
    return [{"id": v.id, "period": v.period, "value": v.value} for v in r.scalars().all()]


# ── AI Insights / Suggestions ─────────────────────────────────────

@router.get("/ai-insights")
@router.get("/ai-suggestions")
async def workflow_ai_suggestions(team_id: str, current_user: User = Depends(get_current_user), _member: TeamMember = Depends(require_team_member), db: AsyncSession = Depends(get_db)):
    """Return AI suggestions for the workflow dashboard."""
    r = await db.execute(select(AiSuggestion).where(AiSuggestion.team_id == team_id))
    return [
        {
            "id": s.id, "title": s.title, "description": s.description,
            "impact": s.impact, "recommendation": s.recommendation,
        }
        for s in r.scalars().all()
    ]
