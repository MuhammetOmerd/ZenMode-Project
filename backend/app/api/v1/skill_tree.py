"""
Skill Tree / Competency Matrix API
Her çalışanın yeteneklerini görsel harita, AI skill analizi, seviye atlama sistemi
"""
from typing import Annotated, Optional, List

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.skill import Skill
from app.api.dependencies import require_team_member
from app.models.team import TeamMember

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


def _out(s: Skill) -> dict:
    return {
        "id": s.id,
        "team_id": s.team_id,
        "user_id": s.user_id,
        "skill_name": s.skill_name,
        "category": s.category,
        "level": s.level,
        "xp": s.xp,
        "xp_to_next": s.xp_to_next,
        "created_at": s.created_at.isoformat(),
        "updated_at": s.updated_at.isoformat(),
    }


# ── Routes ──────────────────────────────────────────────────────

@router.get("/categories")
async def list_categories(
    current_user: Annotated[User, Depends(get_current_user)]
):
    """List all skill categories."""
    return SKILL_CATEGORIES


@router.get("/thresholds")
async def get_thresholds(
    current_user: Annotated[User, Depends(get_current_user)]
):
    """Get XP thresholds for each level."""
    return XP_THRESHOLDS


@router.get("/user/{user_id}")
async def get_user_skills(
    user_id: str,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Get all skills for a specific user within a team."""
    r = await db.execute(
        select(Skill)
        .where(Skill.team_id == team_id, Skill.user_id == user_id)
        .order_by(Skill.xp.desc())
    )
    skills = r.scalars().all()
    return [_out(s) for s in skills]


@router.get("/team-matrix")
async def get_team_matrix(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Get full competency matrix for all users in a team."""
    r = await db.execute(select(Skill).where(Skill.team_id == team_id))
    skills = r.scalars().all()
    user_map = {}
    for s in skills:
        if s.user_id not in user_map:
            user_map[s.user_id] = {"user_id": s.user_id, "skills": [], "total_xp": 0, "avg_level": 0, "skill_count": 0}
        user_map[s.user_id]["skills"].append(_out(s))
        user_map[s.user_id]["total_xp"] += s.xp
        user_map[s.user_id]["skill_count"] += 1
    for uid, data in user_map.items():
        if data["skill_count"] > 0:
            data["avg_level"] = round(sum(s["level"] for s in data["skills"]) / data["skill_count"], 1)
    return list(user_map.values())


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_skill(
    body: SkillCreate,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Add a new skill to a user's skill tree."""
    existing = await db.execute(
        select(Skill).where(
            Skill.team_id == team_id,
            Skill.user_id == body.user_id,
            func.lower(Skill.skill_name) == body.skill_name.lower()
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Bu kullanıcı bu yeteneğe zaten sahip.")

    computed_level = _calc_level(body.xp) if body.xp > 0 else body.level
    xp_to_next = XP_THRESHOLDS.get(computed_level + 1, XP_THRESHOLDS[10]) - body.xp

    new_skill = Skill(
        team_id=team_id,
        user_id=body.user_id,
        skill_name=body.skill_name,
        category=body.category,
        level=computed_level,
        xp=body.xp,
        xp_to_next=xp_to_next,
    )
    db.add(new_skill)
    await db.commit()
    await db.refresh(new_skill)
    return _out(new_skill)


@router.put("/{skill_id}")
async def update_skill(
    skill_id: str,
    body: SkillUpdate,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Update a skill (must belong to the given team)."""
    r = await db.execute(
        select(Skill).where(Skill.id == skill_id, Skill.team_id == team_id)
    )
    skill = r.scalar_one_or_none()
    if not skill:
        raise HTTPException(status_code=404, detail="Yetenek bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    if "xp" in updates:
        updates["level"] = _calc_level(updates["xp"])
        updates["xp_to_next"] = XP_THRESHOLDS.get(updates["level"] + 1, XP_THRESHOLDS[10]) - updates["xp"]

    for field, value in updates.items():
        setattr(skill, field, value)

    await db.commit()
    await db.refresh(skill)
    return _out(skill)


@router.delete("/{skill_id}")
async def delete_skill(
    skill_id: str,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Remove a skill (must belong to the given team)."""
    r = await db.execute(
        select(Skill).where(Skill.id == skill_id, Skill.team_id == team_id)
    )
    skill = r.scalar_one_or_none()
    if not skill:
        raise HTTPException(status_code=404, detail="Yetenek bulunamadı.")

    await db.delete(skill)
    await db.commit()
    return {"success": True, "message": "Yetenek silindi."}


@router.post("/gain-xp")
async def gain_xp(
    body: XPGain,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Add XP to a skill and auto-level-up if threshold reached."""
    r = await db.execute(
        select(Skill).where(
            Skill.team_id == team_id,
            Skill.user_id == body.user_id,
            func.lower(Skill.skill_name) == body.skill_name.lower()
        )
    )
    skill = r.scalar_one_or_none()
    if not skill:
        raise HTTPException(status_code=404, detail="Yetenek bulunamadı. Önce skill oluşturun.")
    old_level = skill.level
    skill.xp += body.xp_amount
    skill.level = _calc_level(skill.xp)
    skill.xp_to_next = XP_THRESHOLDS.get(skill.level + 1, XP_THRESHOLDS[10]) - skill.xp
    await db.commit()
    await db.refresh(skill)
    return {"skill": _out(skill), "leveled_up": skill.level > old_level, "old_level": old_level, "new_level": skill.level, "xp_gained": body.xp_amount}


@router.get("/ai-gaps/{user_id}")
async def ai_skill_gaps(
    user_id: str,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """AI analysis: which skills are missing or weak for this user."""
    r = await db.execute(
        select(Skill).where(Skill.team_id == team_id, Skill.user_id == user_id)
    )
    user_skills = r.scalars().all()

    user_categories = {s.category for s in user_skills}
    user_skill_map = {s.skill_name.lower(): s for s in user_skills}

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
        if s.level <= 2:
            recommendations.append({
                "type": "low_level",
                "severity": "medium",
                "skill_name": s.skill_name,
                "category": s.category,
                "current_level": s.level,
                "message": f"'{s.skill_name}' yeteneğiniz düşük seviyede. Daha fazla pratik yapmanızı öneriyoruz.",
                "xp_needed": XP_THRESHOLDS.get(3, 250) - s.xp
            })

    # Overall score
    total_possible = len(SKILL_CATEGORIES) * 10  # max level per category
    actual = sum(s.level for s in user_skills)
    completeness = round((actual / total_possible) * 100, 1) if total_possible > 0 else 0

    return {
        "user_id": user_id,
        "completeness_score": completeness,
        "total_skills": len(user_skills),
        "recommendations": recommendations,
        "strength_areas": [s.category for s in user_skills if s.level >= 7],
        "weakness_areas": [s.category for s in user_skills if s.level <= 3],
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
