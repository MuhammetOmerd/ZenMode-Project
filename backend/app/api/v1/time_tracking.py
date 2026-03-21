"""
Time Tracking API — PostgreSQL backed
Her görev için başlat/durdur kronometre, haftalık rapor, overwork uyarısı
"""
from typing import Optional
from datetime import datetime, timezone, timedelta
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.time_entry import TimeEntry

router = APIRouter()


# ── Pydantic Models ─────────────────────────────────────────────

class TimerStart(BaseModel):
    user_id: str
    task_id: str
    task_title: Optional[str] = None
    team_id: Optional[str] = None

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
    team_id: Optional[str] = None


# ── Overwork thresholds ─────────────────────────────────────────

DAILY_LIMIT_HOURS = 9
WEEKLY_LIMIT_HOURS = 45
OVERWORK_WARNING_THRESHOLD = 0.85


# ── Helpers ─────────────────────────────────────────────────────

def _entry_to_dict(t: TimeEntry) -> dict:
    return {
        "id": t.id,
        "user_id": t.user_id,
        "team_id": t.team_id,
        "task_id": t.task_id,
        "task_title": t.task_title or "",
        "start_time": t.start_time.isoformat() if t.start_time else None,
        "end_time": t.end_time.isoformat() if t.end_time else None,
        "duration_minutes": t.duration_minutes,
        "is_running": t.is_running,
        "notes": t.notes or "",
        "date": t.date,
        "created_at": t.created_at.isoformat() if t.created_at else None,
    }


# ── Routes ──────────────────────────────────────────────────────

@router.post("/start")
async def start_timer(
    body: TimerStart,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check if user already has an active timer
    result = await db.execute(
        select(TimeEntry).where(TimeEntry.user_id == body.user_id, TimeEntry.is_running == True)
    )
    active = result.scalar_one_or_none()
    if active:
        raise HTTPException(
            status_code=400,
            detail=f"Zaten aktif bir kronometre var: '{active.task_title or 'Bilinmeyen görev'}'. Önce onu durdurun."
        )

    entry = TimeEntry(
        id=str(uuid4()),
        user_id=body.user_id,
        team_id=body.team_id,
        task_id=body.task_id,
        task_title=body.task_title or "",
        start_time=datetime.now(timezone.utc),
        end_time=None,
        duration_minutes=0.0,
        is_running=True,
        notes="",
        date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
    )
    db.add(entry)
    await db.flush()
    await db.refresh(entry)
    return _entry_to_dict(entry)


@router.post("/stop")
async def stop_timer(
    body: TimerStop,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TimeEntry).where(
            TimeEntry.user_id == body.user_id,
            TimeEntry.task_id == body.task_id,
            TimeEntry.is_running == True,
        )
    )
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Bu görev için aktif kronometre bulunamadı.")

    now = datetime.now(timezone.utc)
    start = entry.start_time
    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    duration = (now - start).total_seconds() / 60

    entry.end_time = now
    entry.duration_minutes = round(duration, 1)
    entry.is_running = False
    entry.notes = body.notes or entry.notes or ""

    db.add(entry)
    await db.flush()
    await db.refresh(entry)
    return _entry_to_dict(entry)


@router.get("/active/{user_id}")
async def get_active_timer(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TimeEntry).where(TimeEntry.user_id == user_id, TimeEntry.is_running == True)
    )
    entry = result.scalar_one_or_none()
    if not entry:
        return {"active": False, "timer": None}

    d = _entry_to_dict(entry)
    start = entry.start_time
    if start and start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    elapsed = (datetime.now(timezone.utc) - start).total_seconds() / 60 if start else 0
    d["elapsed_minutes"] = round(elapsed, 1)
    return {"active": True, "timer": d}


@router.post("/manual")
async def add_manual_entry(
    body: ManualEntry,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    entry_date = body.date or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    entry = TimeEntry(
        id=str(uuid4()),
        user_id=body.user_id,
        team_id=body.team_id,
        task_id=body.task_id,
        task_title=body.task_title or "",
        start_time=None,
        end_time=None,
        duration_minutes=float(body.duration_minutes),
        is_running=False,
        notes=body.notes or "",
        date=entry_date,
    )
    db.add(entry)
    await db.flush()
    await db.refresh(entry)
    return _entry_to_dict(entry)


@router.get("/user/{user_id}")
async def get_user_time_entries(
    user_id: str,
    days: int = 7,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
    result = await db.execute(
        select(TimeEntry).where(
            TimeEntry.user_id == user_id,
            TimeEntry.is_running == False,
            TimeEntry.date >= cutoff,
        ).order_by(TimeEntry.date.desc())
    )
    return [_entry_to_dict(e) for e in result.scalars().all()]


@router.get("/weekly-report/{user_id}")
async def weekly_report(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    week_start = (now - timedelta(days=now.weekday())).strftime("%Y-%m-%d")
    today = now.strftime("%Y-%m-%d")

    result = await db.execute(
        select(TimeEntry).where(
            TimeEntry.user_id == user_id,
            TimeEntry.is_running == False,
            TimeEntry.date >= week_start,
        )
    )
    week_entries = result.scalars().all()

    daily_totals: dict = {}
    task_totals: dict = {}

    for e in week_entries:
        daily_totals[e.date] = daily_totals.get(e.date, 0) + e.duration_minutes
        tid = e.task_id
        if tid not in task_totals:
            task_totals[tid] = {"task_id": tid, "task_title": e.task_title or "", "total_minutes": 0, "entries_count": 0}
        task_totals[tid]["total_minutes"] += e.duration_minutes
        task_totals[tid]["entries_count"] += 1

    total_week_minutes = sum(e.duration_minutes for e in week_entries)
    total_week_hours = round(total_week_minutes / 60, 1)
    today_hours = round(daily_totals.get(today, 0) / 60, 1)

    warnings = []
    if today_hours >= DAILY_LIMIT_HOURS:
        warnings.append({"type": "daily_overwork", "severity": "critical",
                          "message": f"Bugün {today_hours} saat çalıştınız. Günlük limit aşıldı!",
                          "hours": today_hours, "limit": DAILY_LIMIT_HOURS})
    elif today_hours >= DAILY_LIMIT_HOURS * OVERWORK_WARNING_THRESHOLD:
        warnings.append({"type": "daily_warning", "severity": "warning",
                          "message": f"Bugün {today_hours} saat çalıştınız. Limite yaklaşıyorsunuz.",
                          "hours": today_hours, "limit": DAILY_LIMIT_HOURS})
    if total_week_hours >= WEEKLY_LIMIT_HOURS:
        warnings.append({"type": "weekly_overwork", "severity": "critical",
                          "message": f"Bu hafta {total_week_hours} saat çalıştınız. Haftalık limit aşıldı!",
                          "hours": total_week_hours, "limit": WEEKLY_LIMIT_HOURS})
    elif total_week_hours >= WEEKLY_LIMIT_HOURS * OVERWORK_WARNING_THRESHOLD:
        warnings.append({"type": "weekly_warning", "severity": "warning",
                          "message": f"Bu hafta {total_week_hours} saat çalıştınız. Limite yaklaşıyorsunuz.",
                          "hours": total_week_hours, "limit": WEEKLY_LIMIT_HOURS})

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
async def delete_time_entry(
    entry_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(TimeEntry).where(TimeEntry.id == entry_id))
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Zaman kaydı bulunamadı.")
    await db.delete(entry)
    return {"success": True, "message": "Zaman kaydı silindi."}
