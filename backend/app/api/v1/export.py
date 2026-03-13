"""
Export API — migrated from teamai-server/routes/export.js
"""
import json
from datetime import datetime, timezone

from fastapi import APIRouter
from fastapi.responses import PlainTextResponse, Response

from app.data.data_store import get_table, parse_tags

router = APIRouter()


@router.get("/dashboard")
async def export_dashboard():
    tasks = get_table("tasks")
    columns = get_table("columns")
    health_stats = get_table("health_stats")
    risk_stats = get_table("risk_stats")
    bottlenecks = get_table("bottlenecks")

    total_tasks = len(tasks)
    done_tasks = sum(1 for t in tasks if t.get("column_id") == "done")
    in_progress = sum(1 for t in tasks if t.get("column_id") == "in-progress")
    todo = sum(1 for t in tasks if t.get("column_id") == "todo")
    review = sum(1 for t in tasks if t.get("column_id") == "review")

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
    ]
    for s in health_stats:
        lines.append(f"  {s.get('title', '')}: {s.get('value', '')}{s.get('sub_text', '')} ({s.get('trend', '')})")

    lines.extend([
        "",
        "──────────────────────────────────────────────────────",
        "  RİSK İSTATİSTİKLERİ",
        "──────────────────────────────────────────────────────",
    ])
    for s in risk_stats:
        lines.append(f"  {s.get('title', '')}: {s.get('value', '')} {s.get('unit', '')} ({s.get('trend', '')})")

    lines.extend([
        "",
        "──────────────────────────────────────────────────────",
        "  DARBOĞAZLAR",
        "──────────────────────────────────────────────────────",
    ])
    for b in bottlenecks:
        lines.append(f"  [{(b.get('severity') or '').upper()}] {b.get('name', '')} — {b.get('description', '')}")

    lines.extend([
        "",
        "──────────────────────────────────────────────────────",
        "  GÖREV DETAYLARI",
        "──────────────────────────────────────────────────────",
    ])

    for col in sorted(columns, key=lambda c: c.get("position", 0)):
        col_tasks = [t for t in tasks if t.get("column_id") == col["id"]]
        if not col_tasks:
            continue
        lines.append("")
        lines.append(f"  ▸ {col['title']} ({len(col_tasks)})")
        for task in col_tasks:
            tags = parse_tags(task.get("tags"))
            lines.append(f"    • [{(task.get('priority') or 'medium').upper()}] {task.get('title', '')}")
            if tags:
                lines.append(f"      Etiketler: {', '.join(tags)}")
            if task.get("progress"):
                lines.append(f"      İlerleme: %{task['progress']}")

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
async def export_json():
    tasks = [
        {**t, "tags": parse_tags(t.get("tags"))}
        for t in get_table("tasks")
    ]
    columns = get_table("columns")
    health_stats = get_table("health_stats")
    risk_stats = get_table("risk_stats")

    export_data = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "tasks": tasks,
        "columns": columns,
        "health_stats": health_stats,
        "risk_stats": risk_stats,
        "summary": {
            "total_tasks": len(tasks),
            "completed": sum(1 for t in tasks if t.get("column_id") == "done"),
            "in_progress": sum(1 for t in tasks if t.get("column_id") == "in-progress"),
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
async def export_csv():
    tasks = get_table("tasks")

    header = "ID,Başlık,Kolon,Öncelik,İlerleme,Puan,Oluşturulma\n"
    rows = []
    for t in tasks:
        title = (t.get("title") or "").replace('"', '""')
        rows.append(
            f'"{t.get("id", "")}","{title}","{t.get("column_id", "")}","{t.get("priority", "medium")}",{t.get("progress", 0)},{t.get("points", 0)},"{t.get("created_at", "")}"'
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
