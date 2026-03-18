"""
Mood / Wellbeing Tracker API
Günlük "nasılsın?" anket, takım mood trendi, Health Matrix entegrasyonu
"""
from typing import Optional, List
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic Models ─────────────────────────────────────────────

class MoodSubmit(BaseModel):
    user_id: str
    score: int = Field(..., ge=1, le=5)  # 1=Çok Kötü, 2=Kötü, 3=Normal, 4=İyi, 5=Çok İyi
    note: Optional[str] = Field(None, max_length=500)
    energy_level: Optional[int] = Field(None, ge=1, le=5)
    stress_level: Optional[int] = Field(None, ge=1, le=5)


# ── Mood labels and emoji mapping ───────────────────────────────

MOOD_LABELS = {
    1: {"label": "Çok Kötü", "emoji": "😫", "color": "#ef4444"},
    2: {"label": "Kötü", "emoji": "😟", "color": "#f97316"},
    3: {"label": "Normal", "emoji": "😐", "color": "#eab308"},
    4: {"label": "İyi", "emoji": "😊", "color": "#22c55e"},
    5: {"label": "Çok İyi", "emoji": "🤩", "color": "#10b981"},
}


# ── Routes ──────────────────────────────────────────────────────

@router.get("/labels")
async def get_mood_labels():
    """Get mood score labels and emojis."""
    return MOOD_LABELS


@router.post("", status_code=201)
async def submit_mood(body: MoodSubmit):
    """Submit daily mood check-in."""
    moods = get_table("mood_entries")
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Check if user already submitted today
    existing = [
        m for m in moods
        if m.get("user_id") == body.user_id and m.get("date") == today
    ]

    if existing:
        # Update existing entry
        idx = find_index(moods, str(existing[0].get("id")))
        if idx != -1:
            moods[idx]["score"] = body.score
            moods[idx]["note"] = body.note or ""
            moods[idx]["energy_level"] = body.energy_level
            moods[idx]["stress_level"] = body.stress_level
            moods[idx]["updated_at"] = datetime.now(timezone.utc).isoformat()
            save_data()
            return moods[idx]

    new_entry = {
        "id": get_next_id("mood_entries"),
        "user_id": body.user_id,
        "score": body.score,
        "note": body.note or "",
        "energy_level": body.energy_level or 3,
        "stress_level": body.stress_level or 3,
        "date": today,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    moods.append(new_entry)
    save_data()
    return new_entry


@router.get("/today/{user_id}")
async def get_today_mood(user_id: str):
    """Check if user already submitted mood today."""
    moods = get_table("mood_entries")
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    entry = next(
        (m for m in moods if m.get("user_id") == user_id and m.get("date") == today),
        None
    )

    return {
        "submitted": entry is not None,
        "entry": entry,
    }


@router.get("/user/{user_id}")
async def get_user_mood_history(user_id: str, days: int = 30):
    """Get user's mood history for the last N days."""
    moods = get_table("mood_entries")
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")

    entries = [
        m for m in moods
        if m.get("user_id") == user_id and m.get("date", "") >= cutoff
    ]

    entries.sort(key=lambda m: m.get("date", ""))

    avg_score = round(sum(m.get("score", 3) for m in entries) / len(entries), 1) if entries else 0
    avg_energy = round(sum(m.get("energy_level", 3) for m in entries) / len(entries), 1) if entries else 0
    avg_stress = round(sum(m.get("stress_level", 3) for m in entries) / len(entries), 1) if entries else 0

    return {
        "user_id": user_id,
        "entries": entries,
        "stats": {
            "avg_score": avg_score,
            "avg_energy": avg_energy,
            "avg_stress": avg_stress,
            "total_entries": len(entries),
            "streak": _calc_streak(entries),
        }
    }


@router.get("/team-trend")
async def get_team_mood_trend(days: int = 14):
    """Get team-wide mood trend (aggregated daily averages)."""
    moods = get_table("mood_entries")
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")

    recent = [m for m in moods if m.get("date", "") >= cutoff]

    # Group by date
    daily_data = {}
    for m in recent:
        day = m.get("date")
        if day not in daily_data:
            daily_data[day] = {"scores": [], "energy": [], "stress": [], "count": 0}
        daily_data[day]["scores"].append(m.get("score", 3))
        daily_data[day]["energy"].append(m.get("energy_level", 3))
        daily_data[day]["stress"].append(m.get("stress_level", 3))
        daily_data[day]["count"] += 1

    trend = []
    for day in sorted(daily_data.keys()):
        d = daily_data[day]
        trend.append({
            "date": day,
            "avg_score": round(sum(d["scores"]) / len(d["scores"]), 1),
            "avg_energy": round(sum(d["energy"]) / len(d["energy"]), 1),
            "avg_stress": round(sum(d["stress"]) / len(d["stress"]), 1),
            "responses": d["count"],
        })

    # Overall team health score (for Health Matrix integration)
    all_scores = [m.get("score", 3) for m in recent]
    team_wellbeing = round((sum(all_scores) / len(all_scores) / 5) * 100, 1) if all_scores else 50

    return {
        "trend": trend,
        "team_wellbeing_score": team_wellbeing,
        "total_responses": len(recent),
        "participation_rate": _calc_participation(recent, days),
    }


@router.get("/health-integration")
async def health_matrix_data():
    """Provide mood data formatted for Health Matrix integration."""
    moods = get_table("mood_entries")
    now = datetime.now(timezone.utc)

    # Last 7 days
    week_cutoff = (now - timedelta(days=7)).strftime("%Y-%m-%d")
    week_moods = [m for m in moods if m.get("date", "") >= week_cutoff]

    if not week_moods:
        return {
            "wellbeing_score": 50,
            "energy_score": 50,
            "stress_score": 50,
            "status": "no_data",
            "alert": None,
        }

    avg_mood = sum(m.get("score", 3) for m in week_moods) / len(week_moods)
    avg_energy = sum(m.get("energy_level", 3) for m in week_moods) / len(week_moods)
    avg_stress = sum(m.get("stress_level", 3) for m in week_moods) / len(week_moods)

    wellbeing = round((avg_mood / 5) * 100, 1)
    energy = round((avg_energy / 5) * 100, 1)
    stress = round((avg_stress / 5) * 100, 1)

    alert = None
    if avg_mood <= 2:
        alert = {
            "type": "critical",
            "message": "Takım morali kritik seviyede! Acil müdahale önerilir."
        }
    elif avg_mood <= 3:
        alert = {
            "type": "warning",
            "message": "Takım morali düşük. Motivasyon artırıcı adımlar atılmalı."
        }
    elif avg_stress >= 4:
        alert = {
            "type": "stress",
            "message": "Takım stres seviyesi yüksek. İş yükü dengelemesi gerekebilir."
        }

    return {
        "wellbeing_score": wellbeing,
        "energy_score": energy,
        "stress_score": round(100 - stress, 1),  # Invert: low stress = high score
        "status": "healthy" if wellbeing >= 70 else "warning" if wellbeing >= 50 else "critical",
        "alert": alert,
        "sample_size": len(week_moods),
    }


def _calc_streak(entries: list) -> int:
    """Calculate consecutive days streak."""
    if not entries:
        return 0

    dates = sorted(set(m.get("date", "") for m in entries), reverse=True)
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
    unique_users = len(set(m.get("user_id") for m in entries))
    unique_dates = len(set(m.get("date") for m in entries))

    if unique_users == 0 or days == 0:
        return 0

    expected = unique_users * days
    actual = len(entries)

    return round(min(100, (actual / expected) * 100), 1)
