"""
Risks API Routes - Placeholder for Proactive Risk Simulator Module
"""
from typing import Annotated, List
import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.api.dependencies import require_team_member
from app.models.team import TeamMember
from app.models.task import Task, TaskStatus, TaskPriority
from app.models.risk_scenario import RiskScenario
from app.models.ai_suggestion import AiSuggestion
from app.models.project_velocity import ProjectVelocity

router = APIRouter()


@router.get("/")
async def list_risk_assessments(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db)
):
    """List risk assessments for a team."""
    # Get active tasks
    query = select(Task).where(
        Task.team_id == team_id,
        Task.status.notin_([TaskStatus.COMPLETED, TaskStatus.CANCELLED])
    )
    result = await db.execute(query)
    tasks = result.scalars().all()

    risks = []
    now = datetime.datetime.now(datetime.timezone.utc)
    
    for task in tasks:
        risk_level = "low"
        reason = []
        
        # Check due date
        if task.due_date:
            days_left = (task.due_date.replace(tzinfo=datetime.timezone.utc) - now).days
            if days_left < 0:
                risk_level = "high"
                reason.append("Overdue")
            elif days_left <= 2:
                risk_level = "medium"
                if risk_level != "high":  # Keep highest risk level
                    risk_level = "medium"
                reason.append("Due soon")

        if risk_level != "low":
            risks.append({
                "task_id": task.id,
                "title": task.title,
                "risk_level": risk_level,
                "reasons": reason,
                "assignee_id": task.assignee_id
            })

    return {"team_id": team_id, "active_risks": risks}


@router.post("/analyze")
async def analyze_project_risks(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db)
):
    """AI-powered project risk analysis."""
    # Analyze workload distribution
    query = select(Task.assignee_id, func.count(Task.id).label('task_count')).where(
        Task.team_id == team_id,
        Task.status.notin_([TaskStatus.COMPLETED, TaskStatus.CANCELLED]),
        Task.assignee_id.isnot(None)
    ).group_by(Task.assignee_id)
    
    result = await db.execute(query)
    workloads = result.all()
    
    overloaded_users = []
    for assignee_id, count in workloads:
        if count > 5:  # Arbitrary threshold for overload
            overloaded_users.append({
                "user_id": assignee_id,
                "active_tasks": count,
                "risk": "Burnout/Bottleneck risk"
            })
            
    return {
        "team_id": team_id,
        "overloaded_members": overloaded_users,
        "general_status": "at_risk" if overloaded_users else "healthy"
    }


@router.get("/critical-path")
async def get_critical_path(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db)
):
    """Get critical path analysis for project tasks."""
    # Fetch high priority tasks as the critical path
    query = select(Task).where(
        Task.team_id == team_id,
        Task.status.notin_([TaskStatus.COMPLETED, TaskStatus.CANCELLED]),
        Task.priority.in_([TaskPriority.HIGH, TaskPriority.URGENT])
    ).order_by(Task.due_date.asc().nulls_last())
    
    result = await db.execute(query)
    critical_tasks = result.scalars().all()
    
    return [
        {
            "id": t.id,
            "title": t.title,
            "priority": t.priority,
            "due_date": t.due_date
        } for t in critical_tasks
    ]


@router.post("/simulate")
async def simulate_scenario(
    team_id: str,
    scenario: dict,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db)
):
    """Simulate a risk scenario — returns full shape expected by the frontend modal."""
    # Task counts
    total_r = await db.execute(select(func.count(Task.id)).where(Task.team_id == team_id))
    total_tasks = total_r.scalar() or 0

    active_r = await db.execute(
        select(func.count(Task.id)).where(
            Task.team_id == team_id,
            Task.status.notin_([TaskStatus.COMPLETED, TaskStatus.CANCELLED])
        )
    )
    active_tasks = active_r.scalar() or 0

    done_r = await db.execute(
        select(func.count(Task.id)).where(
            Task.team_id == team_id,
            Task.status == TaskStatus.COMPLETED
        )
    )
    done_tasks = done_r.scalar() or 0

    # Simulation variables
    capacity_drop = scenario.get("capacity_reduction_percentage", 0)
    delay_days = round((capacity_drop / 100) * active_tasks * 1.5, 1)
    completion_old = round((done_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0
    completion_new = max(0.0, round(completion_old - (capacity_drop * 0.3), 1))
    risk_score_old = min(100, round(active_tasks * 5 + (capacity_drop * 0.2)))
    risk_score_new = min(100, round(risk_score_old + capacity_drop * 0.8))

    # Risk level label from new score
    if risk_score_new < 20:
        risk_level = "Çok Düşük"
    elif risk_score_new < 40:
        risk_level = "Düşük"
    elif risk_score_new < 60:
        risk_level = "Orta"
    elif risk_score_new < 80:
        risk_level = "Yüksek"
    else:
        risk_level = "Kritik"

    # Scenario confidence shifts (RiskScenario table)
    scenario_rows_r = await db.execute(
        select(RiskScenario).where(RiskScenario.team_id == team_id)
    )
    scenario_rows = scenario_rows_r.scalars().all()

    scenario_changes = []
    for s in scenario_rows[:3]:  # cap at 3
        old_conf = (s.data or {}).get("confidence", 50)
        shift = -int(capacity_drop * 0.4) if s.scenario_type == "optimistic" else int(capacity_drop * 0.2)
        new_conf = max(0, min(100, old_conf + shift))
        scenario_changes.append({
            "name": s.scenario_type.capitalize(),
            "type": s.scenario_type,
            "oldConfidence": old_conf,
            "newConfidence": new_conf,
        })

    if not scenario_changes:
        scenario_changes = [
            {"name": "Optimistik", "type": "optimistic", "oldConfidence": 75, "newConfidence": max(0, 75 - int(capacity_drop * 0.4))},
            {"name": "Gerçekçi",   "type": "realistic",  "oldConfidence": 50, "newConfidence": max(0, 50 - int(capacity_drop * 0.1))},
            {"name": "Kötümser",   "type": "pessimistic", "oldConfidence": 25, "newConfidence": min(100, 25 + int(capacity_drop * 0.2))},
        ]

    return {
        "riskLevel": risk_level,
        "summary": (
            f"Kapasite %{capacity_drop} düşürüldüğünde {active_tasks} aktif görevin yaklaşık "
            f"{delay_days} gün gecikeceği tahmin edilmektedir. "
            f"{'Görev yeniden dağılımı önerilir.' if capacity_drop > 20 else 'Yakından izlenmesi önerilir.'}"
        ),
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "statChanges": [
            {"key": "risk_score",  "title": "Risk Skoru",       "oldValue": f"{risk_score_old}",       "newValue": f"{risk_score_new}"},
            {"key": "completion",  "title": "Tamamlanma (%)",    "oldValue": f"%{completion_old}",      "newValue": f"%{completion_new}"},
            {"key": "active",      "title": "Aktif Görev",       "oldValue": f"{active_tasks}",         "newValue": f"{active_tasks}"},
            {"key": "delay",       "title": "Tahmini Gecikme",   "oldValue": "0 gün",                   "newValue": f"{delay_days} gün"},
        ],
        "scenarioChanges": scenario_changes,
        "timelineChanges": [
            {"label": "Q1", "oldValue": completion_old,         "newValue": completion_new},
            {"label": "Q2", "oldValue": min(100, completion_old + 20), "newValue": min(100, completion_new + 15)},
        ],
    }


# ── Risk Scenarios (PostgreSQL) ───────────────────────────────────

class ScenarioUpsert(BaseModel):
    scenario_type: str  # "optimistic" | "realistic" | "pessimistic"
    data: dict


@router.get("/scenarios")
async def list_scenarios(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(select(RiskScenario).where(RiskScenario.team_id == team_id))
    return [{"id": s.id, "scenario_type": s.scenario_type, "data": s.data} for s in r.scalars().all()]


@router.post("/scenarios", status_code=201)
async def upsert_scenario(
    team_id: str,
    body: ScenarioUpsert,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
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


# ── Project Velocity (PostgreSQL) ────────────────────────────────

@router.get("/velocity")
async def list_velocity(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    r = await db.execute(select(ProjectVelocity).where(ProjectVelocity.team_id == team_id).order_by(ProjectVelocity.created_at))
    return [{"id": v.id, "period": v.period, "value": v.value} for v in r.scalars().all()]


# ── UI-facing stat endpoints (used by risks page dashboard) ───────

@router.get("/stats")
async def risk_stats(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Derive stat cards from real task data for the risk dashboard."""
    total = (await db.execute(select(func.count(Task.id)).where(Task.team_id == team_id))).scalar() or 0
    completed = (await db.execute(select(func.count(Task.id)).where(
        Task.team_id == team_id, Task.status == TaskStatus.COMPLETED
    ))).scalar() or 0
    high_priority = (await db.execute(select(func.count(Task.id)).where(
        Task.team_id == team_id,
        Task.priority.in_([TaskPriority.HIGH, TaskPriority.URGENT]),
        Task.status.notin_([TaskStatus.COMPLETED, TaskStatus.CANCELLED]),
    ))).scalar() or 0
    completion_rate = round(completed / total * 100, 1) if total > 0 else 0
    return [
        {"key": "completion_rate", "title": "Tamamlanma Oranı", "value": f"{completion_rate}%",  "unit": "", "icon": "CheckCircle2", "icon_color": "text-emerald-500", "trend": "Genel ilerleme",    "trend_up": True,  "has_bar": 1},
        {"key": "total_tasks",     "title": "Toplam Görev",      "value": total,                 "unit": "", "icon": "Heart",        "icon_color": "text-blue-500",    "trend": "Aktif proje",      "trend_up": True,  "has_bar": 0},
        {"key": "high_priority",   "title": "Yüksek Öncelik",    "value": high_priority,         "unit": "", "icon": "AlertTriangle","icon_color": "text-amber-500",   "trend": "Kritik görevler",  "trend_up": False, "has_bar": 0},
        {"key": "completed",       "title": "Tamamlandı",        "value": completed,             "unit": "", "icon": "Zap",          "icon_color": "text-violet-500",  "trend": "Başarıyla kapandı", "trend_up": True,  "has_bar": 0},
    ]


@router.get("/timeline")
async def risk_timeline(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Return an empty timeline — populated when tasks have due dates."""
    return []


@router.get("/heatmap")
async def risk_heatmap(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Return an empty heatmap grid."""
    return []


@router.get("/suggestions")
async def risk_suggestions(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Return AI suggestions stored for this team."""
    r = await db.execute(select(AiSuggestion).where(AiSuggestion.team_id == team_id))
    return [
        {"id": s.id, "title": s.title, "description": s.description,
         "impact": s.impact, "recommendation": s.recommendation}
        for s in r.scalars().all()
    ]
