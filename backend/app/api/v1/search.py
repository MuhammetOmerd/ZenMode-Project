"""
Search API — PostgreSQL version using SQLAlchemy 2.0 async ORM
"""
from typing import Optional, Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task
from app.models.team import TeamMember

router = APIRouter()

# Static pages list
_PAGES = [
    {"id": "dashboard", "name": "Ana Panel", "description": "Kanban board ve proje özeti", "keywords": "kanban görevler tasks board"},
    {"id": "workflow", "name": "İş Akışı & Bağımlılık", "description": "Bağımlılık haritası ve Gantt", "keywords": "workflow dependency gantt akış"},
    {"id": "health-matrix", "name": "Sağlık Matrisi", "description": "Departman sağlığı ve ROI", "keywords": "health sağlık departman roi nabız"},
    {"id": "risk-dashboard", "name": "Risk Simülasyonu", "description": "Risk analizi ve senaryo karşılaştırması", "keywords": "risk simülasyon senaryo heatmap"},
    {"id": "team", "name": "Takım Yönetimi", "description": "Ekip üyeleri ve performans", "keywords": "team takım ekip üye performans"},
]


@router.get("")
async def global_search(
    team_id: str,
    q: Optional[str] = None,
    type: Optional[str] = "all",
    db: AsyncSession = Depends(get_db),
    current_user: Annotated[User, Depends(get_current_user)] = None,
):
    if not q or len(q.strip()) < 1:
        return {"tasks": [], "pages": [], "users": [], "total": 0}

    query = q.lower().strip()
    results: dict = {"tasks": [], "pages": [], "users": [], "total": 0}

    # Search tasks — title ilike match, scoped to team
    if type in ("all", "tasks"):
        stmt = (
            select(Task)
            .where(Task.team_id == team_id, Task.title.ilike(f"%{query}%"))
            .limit(8)
        )
        task_rows = (await db.execute(stmt)).scalars().all()
        results["tasks"] = [
            {
                "id": t.id,
                "title": t.title,
                "column_id": t.column_id,
                "priority": t.priority.value if t.priority else None,
                "type": "task",
            }
            for t in task_rows
        ]

    # Search pages (static list, no DB needed)
    if type in ("all", "pages"):
        results["pages"] = [
            {"id": p["id"], "name": p["name"], "description": p["description"], "type": "page"}
            for p in _PAGES
            if query in p["name"].lower()
            or query in p["description"].lower()
            or query in p["keywords"]
        ]

    # Search users via TeamMember joined with User
    if type in ("all", "users"):
        stmt = (
            select(TeamMember)
            .where(TeamMember.team_id == team_id)
            .options(selectinload(TeamMember.user))
        )
        members = (await db.execute(stmt)).scalars().all()
        matched = []
        for member in members:
            if member.user is None:
                continue
            full_name = (member.user.full_name or "").lower()
            role = (member.role.value if member.role else "").lower()
            if query in full_name or query in role:
                matched.append(
                    {
                        "id": member.user.id,
                        "name": member.user.full_name,
                        "role": member.role.value if member.role else None,
                        "type": "user",
                    }
                )
        results["users"] = matched[:5]

    results["total"] = (
        len(results["tasks"]) + len(results["pages"]) + len(results["users"])
    )
    return results
