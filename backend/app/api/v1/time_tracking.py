"""
Time Tracking API
Her görev için başlat/durdur kronometre, haftalık rapor, overwork uyarısı
"""
from typing import Optional, List
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic Models ─────────────────────────────────────────────

class TimerStart(BaseModel):
    user_id: str
    task_id: str
    task_title: Optional[str] = None

class TimerStop(BaseModel):
    user_id: str
    task_id: str
    notes: Optional[str] = None

class ManualEntry(BaseModel):
    user_id: str
    task_id: str
    task_title: Optional[str] = None
    duration_minutes: int = Field(..., ge=1, le=1440)
    date: Optional[str] = None
    notes: Optional[str] = None


# ── Overwork thresholds ─────────────────────────────────────────

DAILY_LIMIT_HOURS = 9
WEEKLY_LIMIT_HOURS = 45
OVERWORK_WARNING_THRESHOLD = 0.85  # 85% of limit triggers warning


# ── Routes ──────────────────────────────────────────────────────

@router.post("/start")
async def start_timer(body: TimerStart):
    """Start a timer for a task."""
    timers = get_table("time_entries")

    # Check if user already has an active timer
    active = [t for t in timers if t.get("user_id") == body.user_id and t.get("is_running")]
    if active:
        raise HTTPException(
            status_code=400,
            detail=f"Zaten aktif bir kronometre var: '{active[0].get('task_title', 'Bilinmeyen görev')}'. Önce onu durdurun."
        )

    new_entry = {
        "id": get_next_id("time_entries"),
        "user_id": body.user_id,
        "task_id": body.task_id,
        "task_title": body.task_title or "",
        "start_time": datetime.now(timezone.utc).isoformat(),
        "end_time": None,
        "duration_minutes": 0,
        "is_running": True,
        "notes": "",
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
    }

    timers.append(new_entry)
    save_data()
    return new_entry


@router.post("/stop")
async def stop_timer(body: TimerStop):
    """Stop a running timer."""
    timers = get_table("time_entries")

    target = None
    target_idx = -1
    for i, t in enumerate(timers):
        if t.get("user_id") == body.user_id and t.get("task_id") == body.task_id and t.get("is_running"):
            target = t
            target_idx = i
            break

    if target is None:
        raise HTTPException(status_code=404, detail="Bu görev için aktif kronometre bulunamadı.")

    now = datetime.now(timezone.utc)
    start = datetime.fromisoformat(target["start_time"])
    duration = (now - start).total_seconds() / 60

    target["end_time"] = now.isoformat()
    target["duration_minutes"] = round(duration, 1)
    target["is_running"] = False
    target["notes"] = body.notes or target.get("notes", "")

    timers[target_idx] = target
    save_data()

    return target


@router.get("/active/{user_id}")
async def get_active_timer(user_id: str):
    """Get user's currently active timer."""
    timers = get_table("time_entries")
    active = [t for t in timers if t.get("user_id") == user_id and t.get("is_running")]

    if not active:
        return {"active": False, "timer": None}

    timer = active[0]
    start = datetime.fromisoformat(timer["start_time"])
    elapsed = (datetime.now(timezone.utc) - start).total_seconds() / 60
    timer["elapsed_minutes"] = round(elapsed, 1)

    return {"active": True, "timer": timer}


@router.post("/manual")
async def add_manual_entry(body: ManualEntry):
    """Add a manual time entry."""
    timers = get_table("time_entries")

    entry_date = body.date or datetime.now(timezone.utc).strftime("%Y-%m-%d")

    new_entry = {
        "id": get_next_id("time_entries"),
        "user_id": body.user_id,
        "task_id": body.task_id,
        "task_title": body.task_title or "",
        "start_time": None,
        "end_time": None,
        "duration_minutes": body.duration_minutes,
        "is_running": False,
        "notes": body.notes or "",
        "date": entry_date,
    }

    timers.append(new_entry)
    save_data()
    return new_entry


@router.get("/user/{user_id}")
async def get_user_time_entries(user_id: str, days: int = 7):
    """Get time entries for a user in the last N days."""
    timers = get_table("time_entries")
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")

    entries = [
        t for t in timers
        if t.get("user_id") == user_id
        and not t.get("is_running")
        and t.get("date", "") >= cutoff
    ]

    return sorted(entries, key=lambda t: t.get("date", ""), reverse=True)


@router.get("/weekly-report/{user_id}")
async def weekly_report(user_id: str):
    """Get weekly time tracking report with overwork detection."""
    timers = get_table("time_entries")

    now = datetime.now(timezone.utc)
    week_start = (now - timedelta(days=now.weekday())).strftime("%Y-%m-%d")
    today = now.strftime("%Y-%m-%d")

    week_entries = [
        t for t in timers
        if t.get("user_id") == user_id
        and not t.get("is_running")
        and t.get("date", "") >= week_start
    ]

    # Group by day
    daily_totals = {}
    for entry in week_entries:
        day = entry.get("date", "unknown")
        if day not in daily_totals:
            daily_totals[day] = 0
        daily_totals[day] += entry.get("duration_minutes", 0)

    # Group by task
    task_totals = {}
    for entry in week_entries:
        tid = entry.get("task_id", "unknown")
        if tid not in task_totals:
            task_totals[tid] = {
                "task_id": tid,
                "task_title": entry.get("task_title", ""),
                "total_minutes": 0,
                "entries_count": 0
            }
        task_totals[tid]["total_minutes"] += entry.get("duration_minutes", 0)
        task_totals[tid]["entries_count"] += 1

    total_week_minutes = sum(e.get("duration_minutes", 0) for e in week_entries)
    total_week_hours = round(total_week_minutes / 60, 1)
    today_minutes = daily_totals.get(today, 0)
    today_hours = round(today_minutes / 60, 1)

    # Overwork detection
    warnings = []
    if today_hours >= DAILY_LIMIT_HOURS:
        warnings.append({
            "type": "daily_overwork",
            "severity": "critical",
            "message": f"Bugün {today_hours} saat çalıştınız. Günlük limit {DAILY_LIMIT_HOURS} saati aştınız!",
            "hours": today_hours,
            "limit": DAILY_LIMIT_HOURS
        })
    elif today_hours >= DAILY_LIMIT_HOURS * OVERWORK_WARNING_THRESHOLD:
        warnings.append({
            "type": "daily_warning",
            "severity": "warning",
            "message": f"Bugün {today_hours} saat çalıştınız. Günlük limite yaklaşıyorsunuz.",
            "hours": today_hours,
            "limit": DAILY_LIMIT_HOURS
        })

    if total_week_hours >= WEEKLY_LIMIT_HOURS:
        warnings.append({
            "type": "weekly_overwork",
            "severity": "critical",
            "message": f"Bu hafta {total_week_hours} saat çalıştınız. Haftalık limit {WEEKLY_LIMIT_HOURS} saati aştınız!",
            "hours": total_week_hours,
            "limit": WEEKLY_LIMIT_HOURS
        })
    elif total_week_hours >= WEEKLY_LIMIT_HOURS * OVERWORK_WARNING_THRESHOLD:
        warnings.append({
            "type": "weekly_warning",
            "severity": "warning",
            "message": f"Bu hafta {total_week_hours} saat çalıştınız. Haftalık limite yaklaşıyorsunuz.",
            "hours": total_week_hours,
            "limit": WEEKLY_LIMIT_HOURS
        })

    return {
        "user_id": user_id,
        "week_start": week_start,
        "total_hours": total_week_hours,
        "total_minutes": total_week_minutes,
        "today_hours": today_hours,
        "daily_totals": {k: round(v / 60, 1) for k, v in daily_totals.items()},
        "task_breakdown": sorted(task_totals.values(), key=lambda t: t["total_minutes"], reverse=True),
        "entries_count": len(week_entries),
        "warnings": warnings,
        "daily_limit": DAILY_LIMIT_HOURS,
        "weekly_limit": WEEKLY_LIMIT_HOURS,
    }


@router.delete("/{entry_id}")
async def delete_time_entry(entry_id: str):
    """Delete a time entry."""
    timers = get_table("time_entries")
    idx = find_index(timers, entry_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Zaman kaydı bulunamadı.")

    timers.pop(idx)
    save_data()
    return {"success": True, "message": "Zaman kaydı silindi."}
