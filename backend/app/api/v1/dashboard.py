"""
Dashboard API — migrated from teamai-server/routes/dashboard.js
"""
import time

from fastapi import APIRouter

from app.data.data_store import get_table

router = APIRouter()

# ── Simple in-memory cache ───────────────────────────────────────
_summary_cache = {"data": None, "timestamp": 0}
_CACHE_TTL = 10  # seconds


def _build_summary() -> dict:
    health_stats = get_table("health_stats")
    bottlenecks = get_table("bottlenecks")
    risk_stats = get_table("risk_stats")
    app_config = get_table("app_config")
    tasks = get_table("tasks")
    notifications = get_table("notifications")

    health_row = next((s for s in health_stats if s.get("key") == "global_pulse"), None)
    bottleneck_count = len(bottlenecks)
    risk_row = next((s for s in risk_stats if s.get("key") == "ai_confidence"), None)

    global_score = next((c for c in app_config if c.get("key") == "global_health_score"), None)
    global_score_trend = next((c for c in app_config if c.get("key") == "global_health_trend"), None)
    total_delay = next((c for c in app_config if c.get("key") == "total_delay_days"), None)
    xp = next((c for c in app_config if c.get("key") == "user_xp"), None)

    total_tasks = len(tasks)
    done_tasks = sum(1 for t in tasks if t.get("column_id") == "done")
    in_progress_tasks = sum(1 for t in tasks if t.get("column_id") == "in-progress")
    unread_notifications = sum(1 for n in notifications if n.get("is_read") == 0)

    high_priority = sum(1 for t in tasks if t.get("priority") == "high" and t.get("column_id") != "done")
    recently_completed = sorted(
        [t for t in tasks if t.get("column_id") == "done" and t.get("updated_at")],
        key=lambda t: t.get("updated_at", ""),
        reverse=True,
    )[:3]
    recently_completed = [{"id": t["id"], "title": t["title"], "updated_at": t["updated_at"]} for t in recently_completed]

    return {
        "health": {
            "score": health_row.get("value", "0") if health_row else "0",
            "trend": health_row.get("trend", "0%") if health_row else "0%",
        },
        "bottlenecks": {"count": bottleneck_count},
        "risk": {
            "confidence": risk_row.get("value", "0%") if risk_row else "0%",
        },
        "global": {
            "healthScore": global_score.get("value", "0") if global_score else "0",
            "healthTrend": global_score_trend.get("value", "0%") if global_score_trend else "0%",
        },
        "tasks": {
            "total": total_tasks,
            "done": done_tasks,
            "inProgress": in_progress_tasks,
            "highPriority": high_priority,
            "completionRate": round((done_tasks / total_tasks) * 100) if total_tasks > 0 else 0,
            "recentlyCompleted": recently_completed,
        },
        "totalDelayDays": total_delay.get("value", "0") if total_delay else "0",
        "userXp": xp.get("value", "0") if xp else "0",
        "unreadNotifications": unread_notifications,
        "cached": False,
    }


@router.get("/summary")
async def dashboard_summary():
    now = time.time()
    if _summary_cache["data"] and (now - _summary_cache["timestamp"]) < _CACHE_TTL:
        return {**_summary_cache["data"], "cached": True}

    _summary_cache["data"] = _build_summary()
    _summary_cache["timestamp"] = now
    return _summary_cache["data"]
