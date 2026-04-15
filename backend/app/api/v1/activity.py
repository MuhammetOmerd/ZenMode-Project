# backend/app/api/v1/activity.py
"""Activity Log API — audit trail scoped to a team."""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.activity_log import ActivityLog
from app.api.dependencies import require_team_member
from app.models.team import TeamMember

router = APIRouter()

# ─────────────────────────────────────────────────────────────
# Aksiyon kodu → Türkçe insan dostu etiket + emoji + kategori
# ─────────────────────────────────────────────────────────────
ACTION_LABELS: dict[str, tuple[str, str, str]] = {
    # (label, emoji, category)
    # Görevler
    "task_created":       ("Yeni görev oluşturdu",          "📋", "task"),
    "task_updated":       ("Görevi güncelledi",              "✏️",  "task"),
    "task_moved":         ("Görevi taşıdı",                  "➡️",  "task"),
    "task_deleted":       ("Görevi sildi",                   "🗑️",  "task"),
    "task_assigned":      ("Görevi atadı",                   "👤", "task"),
    "task_completed":     ("Görevi tamamladı",               "✅", "task"),
    "task_reopened":      ("Görevi yeniden açtı",            "🔄", "task"),
    # Sütunlar
    "column_created":     ("Yeni sütun oluşturdu",           "📁", "column"),
    "column_updated":     ("Sütunu güncelledi",              "✏️",  "column"),
    "column_deleted":     ("Sütunu sildi",                   "🗑️",  "column"),
    # Sprintler
    "sprint_created":     ("Yeni sprint oluşturdu",          "🚀", "sprint"),
    "sprint_updated":     ("Sprint güncelledi",              "✏️",  "sprint"),
    "sprint_started":     ("Sprint başlattı",                "▶️",  "sprint"),
    "sprint_completed":   ("Sprint tamamladı",               "🏁", "sprint"),
    "sprint_deleted":     ("Sprint sildi",                   "🗑️",  "sprint"),
    "sprint_item_added":  ("Sprint'e görev ekledi",          "➕", "sprint"),
    "sprint_item_removed":("Sprint'ten görev çıkardı",       "➖", "sprint"),
    # Takım
    "team_created":       ("Yeni takım oluşturdu",           "👥", "team"),
    "team_updated":       ("Takımı güncelledi",              "✏️",  "team"),
    "member_added":       ("Takıma üye ekledi",              "➕", "team"),
    "member_removed":     ("Takımdan üye çıkardı",           "➖", "team"),
    # Kullanıcı
    "user_registered":    ("Kayıt oldu",                     "📝", "user"),
    "user_login":         ("Giriş yaptı",                    "🔐", "user"),
    "profile_updated":    ("Profilini güncelledi",           "✏️",  "user"),
    "password_changed":   ("Şifresini değiştirdi",           "🔑", "user"),
    # Günlük
    "daily_log_created":  ("Günlük log ekledi",              "📝", "log"),
    "daily_log_updated":  ("Günlük log güncelledi",          "✏️",  "log"),
    # Mood
    "mood_logged":        ("Ruh halini kaydetti",            "😊", "mood"),
    # Zaman
    "time_tracked":       ("Zaman kaydı ekledi",             "⏱️",  "time"),
    # YZ
    "ai_analysis":        ("YZ analizi başlattı",            "🤖", "ai"),
    "ai_estimation":      ("YZ puan tahmini yaptı",          "🤖", "ai"),
    # Risk
    "risk_created":       ("Risk kaydetti",                  "⚠️",  "risk"),
    "risk_updated":       ("Riski güncelledi",               "✏️",  "risk"),
    # Ödül
    "badge_awarded":      ("Rozet kazandı",                  "🏆", "reward"),
    "xp_earned":          ("XP kazandı",                     "⭐", "reward"),
}

# İnsan dostu görünen aksiyon etiketi (bilinmeyen action'lar için fallback)
def _humanize_action(action: str) -> tuple[str, str, str]:
    """action kodunu Türkçe label, emoji ve kategoriye çevir."""
    if action in ACTION_LABELS:
        return ACTION_LABELS[action]
    # Bilinmeyen → aksiyon kodunu temizleyip göster
    readable = action.replace("_", " ").capitalize()
    return (readable, "📌", "other")


def _out(a: ActivityLog, user_name: Optional[str] = None) -> dict:
    label, emoji, category = _humanize_action(a.action)
    return {
        "id":          a.id,
        "action":      a.action,          # ham kod (geriye dönük uyumluluk)
        "label":       label,             # Türkçe açıklama
        "emoji":       emoji,
        "category":    category,
        "entity_type": a.entity_type,
        "entity_id":   a.entity_id,
        "metadata":    a.metadata_,
        "user_id":     a.user_id,
        "user_name":   user_name,         # kullanıcı adı (JOIN ile)
        "team_id":     a.team_id,
        "created_at":  a.created_at.isoformat(),
    }


class ActivityOut(BaseModel):
    id: str
    action: str
    label: str
    emoji: str
    category: str
    entity_type: Optional[str]
    entity_id: Optional[str]
    metadata: Optional[dict] = None
    user_id: Optional[str]
    user_name: Optional[str]
    team_id: str
    created_at: str

    model_config = {"from_attributes": True}


class ActivityCreate(BaseModel):
    model_config = {"populate_by_name": True}

    action: str = Field(..., min_length=1, max_length=200)
    entity_type: Optional[str] = None
    entity_id:   Optional[str] = None
    metadata_:   Optional[dict] = Field(None, alias="metadata")


@router.get("", response_model=List[ActivityOut])
async def list_activity(
    team_id: str,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    # ActivityLog + User JOIN
    result = await db.execute(
        select(ActivityLog, User.full_name, User.email)
        .outerjoin(User, ActivityLog.user_id == User.id)
        .where(ActivityLog.team_id == team_id)
        .order_by(ActivityLog.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    rows = result.all()
    return [
        _out(log, full_name or email or "Bilinmeyen")
        for log, full_name, email in rows
    ]


@router.post("", status_code=201)
async def log_activity(
    team_id: str,
    body: ActivityCreate,
    current_user: User = Depends(get_current_user),
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    log = ActivityLog(
        team_id=team_id,
        user_id=current_user.id,
        action=body.action,
        entity_type=body.entity_type,
        entity_id=body.entity_id,
        metadata_=body.metadata_,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return _out(log, current_user.full_name or current_user.email)
