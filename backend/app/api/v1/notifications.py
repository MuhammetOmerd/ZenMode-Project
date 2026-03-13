"""
Notifications API — migrated from teamai-server/routes/notifications.js
"""
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class NotificationCreate(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    type: Optional[str] = "info"


# ── Helpers ──────────────────────────────────────────────────────

def _generate_dynamic_notifications() -> list:
    tasks = get_table("tasks")
    generated = []

    high_pri = [t for t in tasks if t.get("priority") == "high" and t.get("column_id") != "done"]
    if len(high_pri) > 2:
        generated.append({
            "id": f"dyn-highpri-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "message": f"{len(high_pri)} adet yüksek öncelikli görev bekliyor. Acil müdahale gerekebilir.",
            "type": "warning",
            "is_read": 0,
            "is_dynamic": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    review_tasks = [t for t in tasks if t.get("column_id") == "review"]
    if len(review_tasks) > 1:
        generated.append({
            "id": f"dyn-review-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "message": f"{len(review_tasks)} görev inceleme aşamasında bekliyor. İnceleme ekibini bilgilendirin.",
            "type": "info",
            "is_read": 0,
            "is_dynamic": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    total = len(tasks)
    done = sum(1 for t in tasks if t.get("column_id") == "done")
    rate = round((done / total) * 100) if total > 0 else 0
    if 50 <= rate < 100:
        generated.append({
            "id": f"dyn-milestone-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            "message": f"Harika! Görevlerin %{rate}'i tamamlandı. Hedefe yaklaşıyorsunuz!",
            "type": "success",
            "is_read": 0,
            "is_dynamic": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    return generated


# ── Routes (literal paths BEFORE parameterized paths) ────────────

@router.get("/unread-count")
async def unread_count():
    notifications = get_table("notifications")
    count = sum(1 for n in notifications if n.get("is_read") == 0)
    return {"count": count}


@router.patch("/read-all")
async def mark_all_read():
    notifications = get_table("notifications")
    changes = 0
    for n in notifications:
        if n.get("is_read") == 0:
            n["is_read"] = 1
            changes += 1
    if changes > 0:
        save_data()
    return {"success": True, "message": f"{changes} bildirim okundu olarak işaretlendi."}


@router.delete("/read")
async def delete_read():
    notifications = get_table("notifications")
    original_length = len(notifications)
    unread = [n for n in notifications if n.get("is_read") != 1]
    changes = original_length - len(unread)
    notifications.clear()
    notifications.extend(unread)
    if changes > 0:
        save_data()
    return {"success": True, "message": f"{changes} okunmuş bildirim silindi."}


@router.get("/")
async def list_notifications(include_dynamic: Optional[str] = None):
    notifications = list(get_table("notifications"))

    if include_dynamic in ("true", "1"):
        dynamic = _generate_dynamic_notifications()
        notifications = notifications + dynamic

    return sorted(notifications, key=lambda n: n.get("created_at", ""), reverse=True)


@router.post("/", status_code=201)
async def create_notification(body: NotificationCreate):
    if body.type and body.type not in ("info", "warning", "error", "success", "alert"):
        raise HTTPException(status_code=400, detail=f"Geçersiz bildirim tipi: '{body.type}'")

    notifications = get_table("notifications")
    new_notif = {
        "id": get_next_id("notifications"),
        "message": body.message,
        "type": body.type or "info",
        "is_read": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    notifications.append(new_notif)
    save_data()
    return new_notif


@router.patch("/{notif_id}/read")
async def mark_as_read(notif_id: str):
    notifications = get_table("notifications")
    idx = find_index(notifications, notif_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı.")
    notifications[idx]["is_read"] = 1
    save_data()
    return {"success": True, "message": "Bildirim okundu olarak işaretlendi."}


@router.delete("/{notif_id}")
async def delete_notification(notif_id: str):
    notifications = get_table("notifications")
    idx = find_index(notifications, notif_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Bildirim bulunamadı.")
    notifications.pop(idx)
    save_data()
    return {"success": True, "message": "Bildirim silindi."}
