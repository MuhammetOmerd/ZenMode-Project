"""
Mood / Wellbeing Tracker API — PostgreSQL backed
Günlük "nasılsın?" anket, takım mood trendi, Health Matrix entegrasyonu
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
from app.models.mood_entry import MoodEntry

router = APIRouter()


# ── Pydantic Models ─────────────────────────────────────────────

class MoodSubmit(BaseModel):
    user_id: str
    score: int = Field(..., ge=1, le=5)  # 1=Çok Kötü … 5=Çok İyi
    note: Optional[str] = Field(None, max_length=500)
    energy_level: Optional[int] = Field(None, ge=1, le=5)
    stress_level: Optional[int] = Field(None, ge=1, le=5)
    team_id: Optional[str] = None


class MoodEntryOut(BaseModel):
    id: str
    user_id: str
    team_id: Optional[str] = None
    score: int
    note: str
    energy_level: Optional[int] = None
    stress_level: Optional[int] = None
    date: str
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class TodayMoodOut(BaseModel):
    submitted: bool
    entry: Optional[MoodEntryOut] = None


# ── Mood labels and emoji mapping ───────────────────────────────

MOOD_LABELS = {
    1: {"label": "Çok Kötü", "emoji": "😫", "color": "#ef4444"},
    2: {"label": "Kötü",     "emoji": "😟", "color": "#f97316"},
    3: {"label": "Normal",   "emoji": "😐", "color": "#eab308"},
    4: {"label": "İyi",      "emoji": "😊", "color": "#22c55e"},
    5: {"label": "Çok İyi",  "emoji": "🤩", "color": "#10b981"},
}


# ── Helpers ─────────────────────────────────────────────────────

def _entry_to_dict(m: MoodEntry) -> dict:
    return {
        "id": m.id,
        "user_id": m.user_id,
        "team_id": m.team_id,
        "score": m.score,
        "note": m.note or "",
        "energy_level": m.energy_level,
        "stress_level": m.stress_level,
        "date": m.date,
        "created_at": m.created_at.isoformat() if m.created_at else None,
        "updated_at": m.updated_at.isoformat() if m.updated_at else None,
    }


def _calc_streak(entries: list) -> int:
    """Calculate consecutive days streak."""
    if not entries:
        return 0
    dates = sorted(set(e["date"] for e in entries), reverse=True)
    streak = 1
    for i in range(1, len(dates)):
        try:
            d1 = datetime.strptime(dates[i - 1], "%Y-%m-%d")
            d2 = datetime.strptime(dates[i], "%Y-%m-%d")
            if (d1 - d2).days == 1:
                streak += 1
            else:
                break
        except ValueError:
            break
    return streak


def _calc_participation(entries: list, days: int) -> float:
    """Calculate participation rate."""
    unique_users = len(set(e["user_id"] for e in entries))
    if unique_users == 0 or days == 0:
        return 0.0
    expected = unique_users * days
    return round(min(100, (len(entries) / expected) * 100), 1)


# ── Routes ──────────────────────────────────────────────────────

@router.get("/labels")
async def get_mood_labels():
    """Get mood score labels and emojis."""
    return MOOD_LABELS


@router.post("", status_code=201, response_model=MoodEntryOut)
async def submit_mood(
    body: MoodSubmit,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Submit (or update) daily mood check-in — one entry per user per day."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Check if user already submitted today → upsert
    result = await db.execute(
        select(MoodEntry).where(
            MoodEntry.user_id == body.user_id,
            MoodEntry.date == today,
        )
    )
    entry = result.scalar_one_or_none()

    if entry:
        # Update existing
        entry.score = body.score
        entry.note = body.note or ""
        entry.energy_level = body.energy_level if body.energy_level is not None else entry.energy_level
        entry.stress_level = body.stress_level if body.stress_level is not None else entry.stress_level
        db.add(entry)
        await db.flush()
        await db.refresh(entry)
        return _entry_to_dict(entry)

    # Create new entry
    entry = MoodEntry(
        id=str(uuid4()),
        user_id=body.user_id,
        team_id=body.team_id,
        score=body.score,
        note=body.note or "",
        energy_level=body.energy_level if body.energy_level is not None else 3,
        stress_level=body.stress_level if body.stress_level is not None else 3,
        date=today,
    )
    db.add(entry)
    await db.flush()
    await db.refresh(entry)
    return _entry_to_dict(entry)


@router.get("/today/{user_id}", response_model=TodayMoodOut)
async def get_today_mood(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Check if user already submitted mood today."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    result = await db.execute(
        select(MoodEntry).where(MoodEntry.user_id == user_id, MoodEntry.date == today)
    )
    entry = result.scalar_one_or_none()
    return {
        "submitted": entry is not None,
        "entry": _entry_to_dict(entry) if entry else None,
    }


@router.get("/user/{user_id}")
async def get_user_mood_history(
    user_id: str,
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get user's mood history for the last N days."""
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
    result = await db.execute(
        select(MoodEntry).where(
            MoodEntry.user_id == user_id,
            MoodEntry.date >= cutoff,
        ).order_by(MoodEntry.date.asc())
    )
    entries = [_entry_to_dict(e) for e in result.scalars().all()]

    avg_score  = round(sum(e["score"]        for e in entries) / len(entries), 1) if entries else 0
    avg_energy = round(sum(e["energy_level"] for e in entries) / len(entries), 1) if entries else 0
    avg_stress = round(sum(e["stress_level"] for e in entries) / len(entries), 1) if entries else 0

    return {
        "user_id": user_id,
        "entries": entries,
        "stats": {
            "avg_score":     avg_score,
            "avg_energy":    avg_energy,
            "avg_stress":    avg_stress,
            "total_entries": len(entries),
            "streak":        _calc_streak(entries),
        },
    }


@router.get("/team-trend")
async def get_team_mood_trend(
    days: int = 14,
    team_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get team-wide mood trend (aggregated daily averages)."""
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")

    q = select(MoodEntry).where(MoodEntry.date >= cutoff)
    if team_id:
        q = q.where(MoodEntry.team_id == team_id)
    result = await db.execute(q)
    recent = [_entry_to_dict(e) for e in result.scalars().all()]

    # Group by date
    daily_data: dict = {}
    for m in recent:
        day = m["date"]
        if day not in daily_data:
            daily_data[day] = {"scores": [], "energy": [], "stress": [], "count": 0}
        daily_data[day]["scores"].append(m["score"])
        daily_data[day]["energy"].append(m["energy_level"])
        daily_data[day]["stress"].append(m["stress_level"])
        daily_data[day]["count"] += 1

    trend = []
    for day in sorted(daily_data.keys()):
        d = daily_data[day]
        trend.append({
            "date":       day,
            "avg_score":  round(sum(d["scores"]) / len(d["scores"]), 1),
            "avg_energy": round(sum(d["energy"]) / len(d["energy"]), 1),
            "avg_stress": round(sum(d["stress"]) / len(d["stress"]), 1),
            "responses":  d["count"],
        })

    all_scores = [m["score"] for m in recent]
    team_wellbeing = round((sum(all_scores) / len(all_scores) / 5) * 100, 1) if all_scores else 50

    return {
        "trend":                trend,
        "team_wellbeing_score": team_wellbeing,
        "total_responses":      len(recent),
        "participation_rate":   _calc_participation(recent, days),
    }


@router.get("/health-integration")
async def health_matrix_data(
    team_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Provide mood data formatted for Health Matrix integration."""
    week_cutoff = (datetime.now(timezone.utc) - timedelta(days=7)).strftime("%Y-%m-%d")

    q = select(MoodEntry).where(MoodEntry.date >= week_cutoff)
    if team_id:
        q = q.where(MoodEntry.team_id == team_id)
    result = await db.execute(q)
    week_moods = [_entry_to_dict(e) for e in result.scalars().all()]

    if not week_moods:
        return {
            "wellbeing_score": 50,
            "energy_score":    50,
            "stress_score":    50,
            "status":          "no_data",
            "alert":           None,
        }

    avg_mood   = sum(m["score"]        for m in week_moods) / len(week_moods)
    avg_energy = sum(m["energy_level"] for m in week_moods) / len(week_moods)
    avg_stress = sum(m["stress_level"] for m in week_moods) / len(week_moods)

    wellbeing = round((avg_mood   / 5) * 100, 1)
    energy    = round((avg_energy / 5) * 100, 1)
    stress    = round((avg_stress / 5) * 100, 1)

    alert = None
    if avg_mood <= 2:
        alert = {"type": "critical", "message": "Takım morali kritik seviyede! Acil müdahale önerilir."}
    elif avg_mood <= 3:
        alert = {"type": "warning",  "message": "Takım morali düşük. Motivasyon artırıcı adımlar atılmalı."}
    elif avg_stress >= 4:
        alert = {"type": "stress",   "message": "Takım stres seviyesi yüksek. İş yükü dengelemesi gerekebilir."}

    return {
        "wellbeing_score": wellbeing,
        "energy_score":    energy,
        "stress_score":    round(100 - stress, 1),   # invert: low stress = high score
        "status":          "healthy" if wellbeing >= 70 else "warning" if wellbeing >= 50 else "critical",
        "alert":           alert,
        "sample_size":     len(week_moods),
    }
