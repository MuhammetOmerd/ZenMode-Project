"""
Tasks API — migrated from teamai-server/routes/tasks.js
"""
import json
from datetime import datetime, timezone
from typing import Optional, List

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, save_data, find_index, parse_tags

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class TaskCreate(BaseModel):
    id: Optional[str] = None
    title: str = Field(..., min_length=1, max_length=500)
    column_id: Optional[str] = "todo"
    points: Optional[int] = 0
    priority: Optional[str] = "medium"
    tags: Optional[list] = []
    assignee_avatar: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    column_id: Optional[str] = None
    points: Optional[int] = None
    tags: Optional[list] = None
    assignee_avatar: Optional[str] = None
    comments_count: Optional[int] = None
    attachments_count: Optional[int] = None
    ai_suggestion: Optional[str] = None
    ai_warning: Optional[str] = None
    progress: Optional[int] = Field(None, ge=0, le=100)
    priority: Optional[str] = None


class TaskMove(BaseModel):
    column_id: str


class BatchRequest(BaseModel):
    action: str = Field(..., pattern="^(move|delete|update_priority)$")
    task_ids: List[str] = Field(..., min_length=1)
    column_id: Optional[str] = None
    priority: Optional[str] = None


# ── Helpers ──────────────────────────────────────────────────────

def _task_response(task: dict) -> dict:
    return {**task, "tags": parse_tags(task.get("tags"))}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── Routes ───────────────────────────────────────────────────────

@router.get("/stats")
async def task_stats():
    tasks = get_table("tasks")
    columns = get_table("columns")

    total = len(tasks)
    done = sum(1 for t in tasks if t.get("column_id") == "done")

    by_column = sorted(
        [
            {"id": c["id"], "title": c["title"], "count": sum(1 for t in tasks if t.get("column_id") == c["id"])}
            for c in columns
        ],
        key=lambda x: x.get("position", 0),
    )
    return {"total": total, "done": done, "byColumn": by_column}


@router.get("/")
async def list_tasks(
    column_id: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
    assignee: Optional[str] = None,
    sort_by: Optional[str] = None,
    sort_order: Optional[str] = "desc",
    page: Optional[int] = None,
    limit: Optional[int] = 50,
):
    tasks = list(get_table("tasks"))

    if column_id:
        tasks = [t for t in tasks if t.get("column_id") == column_id]
    if priority:
        tasks = [t for t in tasks if t.get("priority") == priority]
    if assignee:
        a = assignee.lower()
        tasks = [t for t in tasks if a in (t.get("assignee_avatar") or "").lower()]
    if search:
        s = search.lower()
        filtered = []
        for t in tasks:
            title = (t.get("title") or "").lower()
            tag_str = " ".join(parse_tags(t.get("tags"))).lower()
            if s in title or s in tag_str:
                filtered.append(t)
        tasks = filtered

    parsed = [_task_response(t) for t in tasks]

    # Sorting
    reverse = sort_order != "asc"
    prio_map = {"high": 3, "medium": 2, "low": 1}

    if sort_by == "priority":
        parsed.sort(key=lambda t: prio_map.get(t.get("priority"), 0), reverse=reverse)
    elif sort_by == "created_at":
        parsed.sort(key=lambda t: t.get("created_at") or "", reverse=reverse)
    elif sort_by == "progress":
        parsed.sort(key=lambda t: t.get("progress") or 0, reverse=reverse)
    elif sort_by == "points":
        parsed.sort(key=lambda t: t.get("points") or 0, reverse=reverse)
    else:
        parsed.sort(key=lambda t: t.get("created_at") or "", reverse=True)

    # Pagination
    if page is not None:
        page_num = max(1, page)
        limit_num = min(100, max(1, limit or 50))
        offset = (page_num - 1) * limit_num
        total = len(parsed)
        return {
            "data": parsed[offset : offset + limit_num],
            "pagination": {
                "page": page_num,
                "limit": limit_num,
                "total": total,
                "totalPages": -(-total // limit_num),
            },
        }

    return parsed


@router.get("/{task_id}")
async def get_task(task_id: str):
    tasks = get_table("tasks")
    idx = find_index(tasks, task_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Görev bulunamadı.")
    return _task_response(tasks[idx])


@router.post("/", status_code=201)
async def create_task(body: TaskCreate):
    columns = get_table("columns")
    col_id = body.column_id or "todo"
    if not any(c["id"] == col_id for c in columns):
        raise HTTPException(status_code=400, detail=f"Geçersiz kolon: '{col_id}'")

    task_id = body.id or f"TSK-{int(datetime.now(timezone.utc).timestamp() * 1000)}"

    new_task = {
        "id": task_id,
        "title": body.title,
        "column_id": col_id,
        "points": body.points or 0,
        "tags": json.dumps(body.tags or []),
        "assignee_avatar": body.assignee_avatar,
        "priority": body.priority or "medium",
        "created_at": _now(),
        "updated_at": _now(),
    }

    get_table("tasks").append(new_task)
    save_data()
    return {**new_task, "tags": body.tags or []}


@router.put("/{task_id}")
async def update_task(task_id: str, body: TaskUpdate):
    tasks = get_table("tasks")
    idx = find_index(tasks, task_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Görev bulunamadı.")

    if body.column_id is not None:
        columns = get_table("columns")
        if not any(c["id"] == body.column_id for c in columns):
            raise HTTPException(status_code=400, detail=f"Geçersiz kolon: '{body.column_id}'")

    if body.priority is not None and body.priority not in ("low", "medium", "high"):
        raise HTTPException(status_code=400, detail=f"Geçersiz öncelik: '{body.priority}'")

    updates = body.model_dump(exclude_unset=True)
    if "tags" in updates:
        updates["tags"] = json.dumps(updates["tags"])
    updates["updated_at"] = _now()

    tasks[idx] = {**tasks[idx], **updates}
    save_data()
    return _task_response(tasks[idx])


@router.patch("/{task_id}/move")
async def move_task(task_id: str, body: TaskMove):
    tasks = get_table("tasks")
    idx = find_index(tasks, task_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Görev bulunamadı.")

    columns = get_table("columns")
    if not any(c["id"] == body.column_id for c in columns):
        raise HTTPException(status_code=400, detail=f"Geçersiz kolon: '{body.column_id}'")

    tasks[idx]["column_id"] = body.column_id
    tasks[idx]["updated_at"] = _now()
    save_data()
    return _task_response(tasks[idx])


@router.delete("/{task_id}")
async def delete_task(task_id: str):
    tasks = get_table("tasks")
    idx = find_index(tasks, task_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Görev bulunamadı.")
    tasks.pop(idx)
    save_data()
    return {"success": True, "message": "Görev silindi."}


@router.post("/batch")
async def batch_operations(body: BatchRequest):
    tasks = get_table("tasks")
    results = {"success": 0, "failed": 0, "errors": []}

    for tid in body.task_ids:
        idx = find_index(tasks, tid)
        if idx == -1:
            results["failed"] += 1
            results["errors"].append(f"Görev '{tid}' bulunamadı.")
            continue

        if body.action == "move":
            if not body.column_id:
                results["failed"] += 1
                results["errors"].append("'column_id' gerekli.")
                continue
            columns = get_table("columns")
            if not any(c["id"] == body.column_id for c in columns):
                results["failed"] += 1
                results["errors"].append(f"Geçersiz kolon: '{body.column_id}'")
                continue
            tasks[idx]["column_id"] = body.column_id
            tasks[idx]["updated_at"] = _now()
            results["success"] += 1

        elif body.action == "delete":
            tasks.pop(idx)
            results["success"] += 1

        elif body.action == "update_priority":
            if not body.priority or body.priority not in ("low", "medium", "high"):
                results["failed"] += 1
                results["errors"].append(f"Geçersiz öncelik: '{body.priority}'")
                continue
            tasks[idx]["priority"] = body.priority
            tasks[idx]["updated_at"] = _now()
            results["success"] += 1

    save_data()
    return {
        "success": True,
        "message": f"{results['success']} görev işlendi, {results['failed']} hata.",
        **results,
    }
