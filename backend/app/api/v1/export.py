"""
Export API — PostgreSQL version using SQLAlchemy 2.0 async ORM
"""
import json
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task
from app.models.column import Column
from app.api.dependencies import require_team_member
from app.models.team import TeamMember

router = APIRouter()


@router.get("/dashboard")
async def export_dashboard(
    team_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    _member: TeamMember = Depends(require_team_member),
):
    tasks_r = await db.execute(
        select(Task).where(Task.team_id == team_id, Task.deleted_at == None)  # noqa: E711
    )
    tasks = tasks_r.scalars().all()

    cols_r = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    columns = cols_r.scalars().all()

    # Build a column_id -> title map for grouping
    col_map = {col.id: col for col in columns}

    total_tasks = len(tasks)

    # Group tasks by column_id for counts; detect "done/in-progress/todo/review"
    # by checking column titles (case-insensitive substring match)
    done_col_ids = {c.id for c in columns if "done" in c.title.lower() or "tamamlan" in c.title.lower()}
    in_progress_col_ids = {c.id for c in columns if "progress" in c.title.lower() or "devam" in c.title.lower()}
    todo_col_ids = {c.id for c in columns if "todo" in c.title.lower() or "bekle" in c.title.lower()}
    review_col_ids = {c.id for c in columns if "review" in c.title.lower() or "inceleme" in c.title.lower()}

    done_tasks = sum(1 for t in tasks if str(t.column_id) in done_col_ids)
    in_progress = sum(1 for t in tasks if str(t.column_id) in in_progress_col_ids)
    todo = sum(1 for t in tasks if str(t.column_id) in todo_col_ids)
    review = sum(1 for t in tasks if str(t.column_id) in review_col_ids)

    now_str = datetime.now(timezone.utc).strftime("%d.%m.%Y %H:%M")

    lines = [
        "═══════════════════════════════════════════════════════",
        "            TEAMAI HUB — PROJE RAPORU",
        "═══════════════════════════════════════════════════════",
        "",
        f"Tarih: {now_str}",
        "",
        "──────────────────────────────────────────────────────",
        "  GÖREV ÖZETİ",
        "──────────────────────────────────────────────────────",
        f"  Toplam Görev     : {total_tasks}",
        f"  Tamamlanan       : {done_tasks} ({round((done_tasks / total_tasks) * 100) if total_tasks > 0 else 0}%)",
        f"  Devam Eden       : {in_progress}",
        f"  Bekleyen         : {todo}",
        f"  İncelemede       : {review}",
        "",
        "──────────────────────────────────────────────────────",
        "  SAĞLIK İSTATİSTİKLERİ",
        "──────────────────────────────────────────────────────",
        "  (Henüz veri yok — ilerleyen sürümde eklenecek)",
        "",
        "──────────────────────────────────────────────────────",
        "  RİSK İSTATİSTİKLERİ",
        "──────────────────────────────────────────────────────",
        "  (Henüz veri yok — ilerleyen sürümde eklenecek)",
        "",
        "──────────────────────────────────────────────────────",
        "  DARBOĞAZLAR",
        "──────────────────────────────────────────────────────",
        "  (Henüz veri yok — ilerleyen sürümde eklenecek)",
        "",
        "──────────────────────────────────────────────────────",
        "  GÖREV DETAYLARI",
        "──────────────────────────────────────────────────────",
    ]

    for col in columns:
        col_tasks = [t for t in tasks if str(t.column_id) == str(col.id)]
        if not col_tasks:
            continue
        lines.append("")
        lines.append(f"  ▸ {col.title} ({len(col_tasks)})")
        for task in col_tasks:
            tags = task.tags or []
            priority_val = task.priority.value if task.priority else "medium"
            lines.append(f"    • [{priority_val.upper()}] {task.title or ''}")
            if tags:
                lines.append(f"      Etiketler: {', '.join(tags)}")
            if task.progress:
                lines.append(f"      İlerleme: %{task.progress}")

    lines.extend([
        "",
        "═══════════════════════════════════════════════════════",
        "  Rapor TeamAI Hub tarafından otomatik oluşturulmuştur.",
        "═══════════════════════════════════════════════════════",
    ])

    content = "\n".join(lines)
    date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    return PlainTextResponse(
        content=content,
        headers={
            "Content-Disposition": f'attachment; filename="teamai-rapor-{date_str}.txt"',
        },
    )


@router.get("/json")
async def export_json(
    team_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    _member: TeamMember = Depends(require_team_member),
):
    tasks_r = await db.execute(
        select(Task).where(Task.team_id == team_id, Task.deleted_at == None)  # noqa: E711
    )
    tasks = tasks_r.scalars().all()

    cols_r = await db.execute(
        select(Column).where(Column.team_id == team_id).order_by(Column.position)
    )
    columns = cols_r.scalars().all()

    # Detect completion columns by title keywords — same logic as /export/dashboard
    done_col_ids = {c.id for c in columns if "done" in c.title.lower() or "tamamlan" in c.title.lower()}
    in_progress_col_ids = {c.id for c in columns if "progress" in c.title.lower() or "devam" in c.title.lower()}

    tasks_data = [
        {
            "id": t.id,
            "title": t.title,
            "column_id": t.column_id,
            "priority": t.priority.value if t.priority else None,
            "progress": t.progress,
            "points": t.points,
            "tags": t.tags or [],
            "created_at": t.created_at.isoformat() if t.created_at else None,
            "team_id": t.team_id,
        }
        for t in tasks
    ]
    columns_data = [
        {
            "id": c.id,
            "title": c.title,
            "position": c.position,
            "team_id": c.team_id,
        }
        for c in columns
    ]

    export_data = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "tasks": tasks_data,
        "columns": columns_data,
        "health_stats": [],
        "risk_stats": [],
        "summary": {
            "total_tasks": len(tasks_data),
            # Use actual column IDs — comparing column_id (UUID) to "done" is always False
            "completed": sum(1 for t in tasks if str(t.column_id) in done_col_ids),
            "in_progress": sum(1 for t in tasks if str(t.column_id) in in_progress_col_ids),
        },
    }

    date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return Response(
        content=json.dumps(export_data, ensure_ascii=False, indent=2),
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="teamai-export-{date_str}.json"',
        },
    )


@router.get("/csv")
async def export_csv(
    team_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    _member: TeamMember = Depends(require_team_member),
):
    tasks_r = await db.execute(
        select(Task).where(Task.team_id == team_id, Task.deleted_at == None)  # noqa: E711
    )
    tasks = tasks_r.scalars().all()

    header = "ID,Başlık,Kolon,Öncelik,İlerleme,Puan,Oluşturulma\n"
    rows = []
    for t in tasks:
        title = (t.title or "").replace('"', '""')
        priority_val = t.priority.value if t.priority else "medium"
        created_at_str = t.created_at.isoformat() if t.created_at else ""
        rows.append(
            f'"{t.id}","{title}","{t.column_id or ""}","{priority_val}",{t.progress or 0},{t.points or 0},"{created_at_str}"'
        )

    content = "\ufeff" + header + "\n".join(rows)  # BOM for Excel UTF-8
    date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="teamai-tasks-{date_str}.csv"',
        },
    )
