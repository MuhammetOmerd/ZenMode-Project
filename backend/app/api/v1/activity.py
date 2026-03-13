"""
Activity API — migrated from teamai-server/routes/activity.js
"""
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.data.data_store import db_data, save_data

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class ActivityCreate(BaseModel):
    action: str
    type: Optional[str] = "system"
    entity_id: Optional[str] = None
    entity_name: Optional[str] = None
    details: Optional[str] = None


# ── Helpers ──────────────────────────────────────────────────────

def _ensure_log() -> list:
    if "activity_log" not in db_data:
        db_data["activity_log"] = []
    return db_data["activity_log"]


# ── Routes ───────────────────────────────────────────────────────

@router.get("/")
async def list_activity(
    limit: Optional[int] = 20,
    offset: Optional[int] = 0,
    type: Optional[str] = None,
):
    logs = list(_ensure_log())

    if type:
        logs = [l for l in logs if l.get("type") == type]

    logs.sort(key=lambda l: l.get("timestamp", ""), reverse=True)

    limit_num = min(100, max(1, limit or 20))
    offset_num = max(0, offset or 0)

    return {
        "data": logs[offset_num : offset_num + limit_num],
        "total": len(logs),
        "limit": limit_num,
        "offset": offset_num,
    }


@router.post("/", status_code=201)
async def log_activity(body: ActivityCreate):
    if not body.action:
        raise HTTPException(status_code=400, detail="'action' alanı zorunludur.")

    log = _ensure_log()
    entry = {
        "id": f"act-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        "action": body.action,
        "type": body.type or "system",
        "entity_id": body.entity_id,
        "entity_name": body.entity_name,
        "details": body.details,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "user": "Hamza Yılmaz",
    }

    log.append(entry)

    # Keep max 200 entries
    if len(log) > 200:
        del log[: len(log) - 200]

    save_data()
    return entry


@router.delete("/")
async def clear_activity():
    log = _ensure_log()
    log.clear()
    save_data()
    return {"success": True, "message": "Aktivite geçmişi temizlendi."}
