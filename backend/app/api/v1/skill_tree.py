"""
Skill Tree / Competency Matrix API
Her çalışanın yeteneklerini görsel harita, AI skill analizi, seviye atlama sistemi
"""
from typing import Optional, List
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic Models ─────────────────────────────────────────────

class SkillCreate(BaseModel):
    user_id: str
    skill_name: str = Field(..., min_length=1, max_length=200)
    category: str = Field("general", max_length=100)
    level: int = Field(1, ge=1, le=10)
    xp: int = Field(0, ge=0)

class SkillUpdate(BaseModel):
    skill_name: Optional[str] = Field(None, min_length=1, max_length=200)
    category: Optional[str] = None
    level: Optional[int] = Field(None, ge=1, le=10)
    xp: Optional[int] = Field(None, ge=0)

class XPGain(BaseModel):
    user_id: str
    skill_name: str
    xp_amount: int = Field(..., ge=1, le=1000)


# ── XP thresholds per level ─────────────────────────────────────

XP_THRESHOLDS = {
    1: 0, 2: 100, 3: 250, 4: 500, 5: 800,
    6: 1200, 7: 1700, 8: 2400, 9: 3200, 10: 4200
}

SKILL_CATEGORIES = [
    {"id": "frontend", "name": "Frontend", "color": "#3b82f6", "icon": "Monitor"},
    {"id": "backend", "name": "Backend", "color": "#10b981", "icon": "Server"},
    {"id": "design", "name": "UI/UX Design", "color": "#f59e0b", "icon": "Palette"},
    {"id": "devops", "name": "DevOps", "color": "#8b5cf6", "icon": "Cloud"},
    {"id": "data", "name": "Data & AI", "color": "#ec4899", "icon": "Brain"},
    {"id": "management", "name": "Yönetim", "color": "#06b6d4", "icon": "Users"},
    {"id": "communication", "name": "İletişim", "color": "#f97316", "icon": "MessageCircle"},
    {"id": "general", "name": "Genel", "color": "#6b7280", "icon": "Star"},
]


def _calc_level(xp: int) -> int:
    """Calculate level from total XP."""
    level = 1
    for lvl, threshold in sorted(XP_THRESHOLDS.items()):
        if xp >= threshold:
            level = lvl
    return level


# ── Routes ──────────────────────────────────────────────────────

@router.get("/categories")
async def list_categories():
    """List all skill categories."""
    return SKILL_CATEGORIES


@router.get("/thresholds")
async def get_thresholds():
    """Get XP thresholds for each level."""
    return XP_THRESHOLDS


@router.get("/user/{user_id}")
async def get_user_skills(user_id: str):
    """Get all skills for a specific user."""
    skills = get_table("skills")
    user_skills = [s for s in skills if s.get("user_id") == user_id]
    return sorted(user_skills, key=lambda s: s.get("xp", 0), reverse=True)


@router.get("/team-matrix")
async def get_team_matrix(team_id: Optional[str] = None):
    """Get full competency matrix for all users (skill map)."""
    skills = get_table("skills")

    # Group by user
    user_map = {}
    for s in skills:
        uid = s.get("user_id")
        if uid not in user_map:
            user_map[uid] = {
                "user_id": uid,
                "skills": [],
                "total_xp": 0,
                "avg_level": 0,
                "skill_count": 0
            }
        user_map[uid]["skills"].append(s)
        user_map[uid]["total_xp"] += s.get("xp", 0)
        user_map[uid]["skill_count"] += 1

    for uid, data in user_map.items():
        if data["skill_count"] > 0:
            data["avg_level"] = round(
                sum(s.get("level", 1) for s in data["skills"]) / data["skill_count"], 1
            )

    return list(user_map.values())


@router.post("", status_code=201)
async def create_skill(body: SkillCreate):
    """Add a new skill to a user's skill tree."""
    skills = get_table("skills")

    # Check duplicate
    for s in skills:
        if s.get("user_id") == body.user_id and s.get("skill_name", "").lower() == body.skill_name.lower():
            raise HTTPException(status_code=400, detail="Bu kullanıcı bu yeteneğe zaten sahip.")

    new_skill = {
        "id": get_next_id("skills"),
        "user_id": body.user_id,
        "skill_name": body.skill_name,
        "category": body.category,
        "level": _calc_level(body.xp) if body.xp > 0 else body.level,
        "xp": body.xp,
        "xp_to_next": XP_THRESHOLDS.get(_calc_level(body.xp) + 1, XP_THRESHOLDS[10]) - body.xp,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    skills.append(new_skill)
    save_data()
    return new_skill


@router.put("/{skill_id}")
async def update_skill(skill_id: str, body: SkillUpdate):
    """Update a skill."""
    skills = get_table("skills")
    idx = find_index(skills, skill_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Yetenek bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    if "xp" in updates:
        updates["level"] = _calc_level(updates["xp"])
        updates["xp_to_next"] = XP_THRESHOLDS.get(updates["level"] + 1, XP_THRESHOLDS[10]) - updates["xp"]

    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    skills[idx] = {**skills[idx], **updates}
    save_data()
    return skills[idx]


@router.delete("/{skill_id}")
async def delete_skill(skill_id: str):
    """Remove a skill from a user."""
    skills = get_table("skills")
    idx = find_index(skills, skill_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Yetenek bulunamadı.")

    skills.pop(idx)
    save_data()
    return {"success": True, "message": "Yetenek silindi."}


@router.post("/gain-xp")
async def gain_xp(body: XPGain):
    """Add XP to a skill and auto-level-up if threshold reached."""
    skills = get_table("skills")

    target = None
    target_idx = -1
    for i, s in enumerate(skills):
        if s.get("user_id") == body.user_id and s.get("skill_name", "").lower() == body.skill_name.lower():
            target = s
            target_idx = i
            break

    if target is None:
        raise HTTPException(status_code=404, detail="Yetenek bulunamadı. Önce skill oluşturun.")

    old_level = target.get("level", 1)
    new_xp = target.get("xp", 0) + body.xp_amount
    new_level = _calc_level(new_xp)
    leveled_up = new_level > old_level

    target["xp"] = new_xp
    target["level"] = new_level
    target["xp_to_next"] = XP_THRESHOLDS.get(new_level + 1, XP_THRESHOLDS[10]) - new_xp
    target["updated_at"] = datetime.now(timezone.utc).isoformat()

    skills[target_idx] = target
    save_data()

    return {
        "skill": target,
        "leveled_up": leveled_up,
        "old_level": old_level,
        "new_level": new_level,
        "xp_gained": body.xp_amount,
    }


@router.get("/ai-gaps/{user_id}")
async def ai_skill_gaps(user_id: str):
    """AI analysis: which skills are missing or weak for this user."""
    skills = get_table("skills")
    user_skills = [s for s in skills if s.get("user_id") == user_id]

    user_categories = {s.get("category") for s in user_skills}
    user_skill_map = {s.get("skill_name", "").lower(): s for s in user_skills}

    recommendations = []

    # Check missing categories
    for cat in SKILL_CATEGORIES:
        if cat["id"] not in user_categories:
            recommendations.append({
                "type": "missing_category",
                "severity": "high",
                "category": cat["id"],
                "category_name": cat["name"],
                "message": f"{cat['name']} kategorisinde hiç yeteneğiniz yok. Bu alanı geliştirmenizi öneriyoruz.",
                "suggested_skills": _get_suggested_skills(cat["id"])
            })

    # Check low-level skills
    for s in user_skills:
        if s.get("level", 1) <= 2:
            recommendations.append({
                "type": "low_level",
                "severity": "medium",
                "skill_name": s.get("skill_name"),
                "category": s.get("category"),
                "current_level": s.get("level", 1),
                "message": f"'{s.get('skill_name')}' yeteneğiniz düşük seviyede. Daha fazla pratik yapmanızı öneriyoruz.",
                "xp_needed": XP_THRESHOLDS.get(3, 250) - s.get("xp", 0)
            })

    # Overall score
    total_possible = len(SKILL_CATEGORIES) * 10  # max level per category
    actual = sum(s.get("level", 1) for s in user_skills)
    completeness = round((actual / total_possible) * 100, 1) if total_possible > 0 else 0

    return {
        "user_id": user_id,
        "completeness_score": completeness,
        "total_skills": len(user_skills),
        "recommendations": recommendations,
        "strength_areas": [s.get("category") for s in user_skills if s.get("level", 1) >= 7],
        "weakness_areas": [s.get("category") for s in user_skills if s.get("level", 1) <= 3],
    }


def _get_suggested_skills(category: str) -> List[str]:
    """Return suggested skills for a category."""
    suggestions = {
        "frontend": ["React", "TypeScript", "CSS/Tailwind", "Next.js"],
        "backend": ["Python", "FastAPI", "Node.js", "SQL"],
        "design": ["Figma", "UI Tasarım", "UX Araştırma", "Prototipleme"],
        "devops": ["Docker", "CI/CD", "AWS/Cloud", "Kubernetes"],
        "data": ["Python/Pandas", "Machine Learning", "SQL", "Veri Görselleştirme"],
        "management": ["Proje Yönetimi", "Agile/Scrum", "Liderlik", "Planlama"],
        "communication": ["Sunum", "Dokümantasyon", "Müşteri İletişimi", "Takım İletişimi"],
        "general": ["Problem Çözme", "Zaman Yönetimi", "Araştırma", "Öğrenme"],
    }
    return suggestions.get(category, ["Genel Yetenek"])
