"""
Search API — migrated from teamai-server/routes/search.js
"""
from typing import Optional

from fastapi import APIRouter

from app.data.data_store import get_table, parse_tags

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
async def global_search(q: Optional[str] = None, type: Optional[str] = "all"):
    if not q or len(q.strip()) < 1:
        return {"tasks": [], "pages": [], "users": [], "total": 0}

    query = q.lower().strip()
    results = {"tasks": [], "pages": [], "users": [], "total": 0}

    # Search tasks
    if type in ("all", "tasks"):
        tasks = get_table("tasks")
        matched = []
        for t in tasks:
            title = (t.get("title") or "").lower()
            tag_str = " ".join(parse_tags(t.get("tags"))).lower()
            if query in title or query in tag_str:
                matched.append({
                    "id": t["id"],
                    "title": t.get("title"),
                    "column_id": t.get("column_id"),
                    "priority": t.get("priority"),
                    "type": "task",
                })
        results["tasks"] = matched[:8]

    # Search pages
    if type in ("all", "pages"):
        results["pages"] = [
            {"id": p["id"], "name": p["name"], "description": p["description"], "type": "page"}
            for p in _PAGES
            if query in p["name"].lower() or query in p["description"].lower() or query in p["keywords"]
        ]

    # Search users
    if type in ("all", "users"):
        users = get_table("users")
        matched = []
        for u in users:
            name = (u.get("name") or "").lower()
            role = (u.get("role") or "").lower()
            if query in name or query in role:
                matched.append({
                    "id": u["id"],
                    "name": u.get("name"),
                    "role": u.get("role"),
                    "avatar": u.get("avatar_url"),
                    "type": "user",
                })
        results["users"] = matched[:5]

    results["total"] = len(results["tasks"]) + len(results["pages"]) + len(results["users"])
    return results
