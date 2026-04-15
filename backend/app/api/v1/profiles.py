"""
Profiles API Routes - Team Member Profile Module (Ekip Üye Profili Çıkarma)
Options B + C + D fully implemented.
"""
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from pydantic import BaseModel, Field

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.team import TeamMember, TeamRole
from app.api.dependencies import require_team_member
from app.services.profile_service import (
    get_member_stats, analyze_performance,
    get_team_ranking, get_contribution_grid,
    get_member_vs_team, get_leader_dashboard,
)
from app.services.recommendation_service import (
    recommend_assignee, get_workload_balance, predict_completion_time,
)

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class MemberProfileSummary(BaseModel):
    """Brief profile for list view."""
    user_id: str
    full_name: str
    email: str
    role: str
    tasks_total: int
    tasks_completed: int
    completion_rate: float
    avg_report_score: float
    total_badges: int
    notes: Optional[dict] = None


class MemberProfileDetail(BaseModel):
    """Full profile with stats and analysis."""
    user_id: str
    full_name: str
    email: str
    role: str
    joined_at: str
    notes: Optional[dict] = None
    stats: dict
    analysis: Optional[dict] = None


class NotesUpdate(BaseModel):
    """Schema for updating leader notes."""
    content: Optional[str] = None
    tags: Optional[List[str]] = None
    rating: Optional[int] = None  # 1-5 leader rating


class TaskRecommendationRequest(BaseModel):
    """Schema for task assignment recommendation."""
    title: Optional[str] = Field(None, description="Görev başlığı")
    difficulty_level: int = Field(5, ge=1, le=10, description="Zorluk seviyesi (1-10)")
    priority: str = Field("medium", description="Öncelik: low, medium, high, urgent")


class PredictionRequest(BaseModel):
    """Schema for completion time prediction."""
    difficulty_level: int = Field(5, ge=1, le=10, description="Zorluk seviyesi (1-10)")
    title: Optional[str] = Field(None, description="Görev başlığı")


# ══════════════════════════════════════════════════════════════════
# OPTION B — Basic Profile Endpoints
# ══════════════════════════════════════════════════════════════════

@router.get("", response_model=List[MemberProfileSummary])
async def list_team_profiles(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """List team member profiles with summary statistics."""
    # Verify user is in the team
    user_membership = await db.execute(
        select(TeamMember).where(
            and_(TeamMember.user_id == current_user.id, TeamMember.team_id == team_id)
        )
    )
    if not user_membership.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")

    # Get all team members
    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id)
        .order_by(TeamMember.created_at)
    )
    members = result.scalars().all()

    profiles = []
    for member in members:
        stats = await get_member_stats(db, user_id=member.user_id, team_id=team_id)
        profiles.append(MemberProfileSummary(
            user_id=member.user_id,
            full_name=member.user.full_name if member.user else "Bilinmeyen",
            email=member.user.email if member.user else "",
            role=member.role.value if isinstance(member.role, TeamRole) else str(member.role),
            tasks_total=stats["tasks"]["total"],
            tasks_completed=stats["tasks"]["completed"],
            completion_rate=stats["tasks"]["completion_rate"],
            avg_report_score=stats["reports"]["avg_score"],
            total_badges=stats["rewards"]["total_badges"],
            notes=member.notes,
        ))

    return profiles


@router.get("/ranking")
async def team_ranking(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Get team member ranking by composite performance score."""
    await _verify_team_access(db, current_user.id, team_id)
    return await get_team_ranking(db, team_id=team_id)


@router.get("/leader-dashboard")
async def leader_dashboard(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Leader dashboard — all members' performance + alerts. Owner/Admin only."""
    role = await _get_user_role(db, current_user.id, team_id)
    if not role or role not in [TeamRole.OWNER, TeamRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bu dashboard'a yalnızca Owner/Admin erişebilir")
    return await get_leader_dashboard(db, team_id=team_id)


@router.get("/workload")
async def workload_balance(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Analyze workload distribution across the team with rebalancing suggestions."""
    await _verify_team_access(db, current_user.id, team_id)
    return await get_workload_balance(db, team_id=team_id)


@router.post("/recommend-assignee")
async def task_recommendation(
    team_id: str,
    task_data: TaskRecommendationRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Recommend the best team member to assign a task to (AI-powered)."""
    await _verify_team_access(db, current_user.id, team_id)
    return await recommend_assignee(db, team_id=team_id, task_data=task_data.model_dump())


@router.get("/{user_id}", response_model=MemberProfileDetail)
async def get_member_profile(
    user_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """Get detailed member profile with statistics."""
    # Find the user
    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

    # Get membership info
    role = "member"
    joined_at = ""
    notes = None

    if team_id:
        member_result = await db.execute(
            select(TeamMember).where(
                and_(TeamMember.user_id == user_id, TeamMember.team_id == team_id)
            )
        )
        member = member_result.scalar_one_or_none()
        if member:
            role = member.role.value if isinstance(member.role, TeamRole) else str(member.role)
            joined_at = member.created_at.isoformat() if member.created_at else ""
            notes = member.notes

    # Get stats
    stats = await get_member_stats(db, user_id=user_id, team_id=team_id)

    return MemberProfileDetail(
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=role,
        joined_at=joined_at or (user.created_at.isoformat() if user.created_at else ""),
        notes=notes,
        stats=stats,
    )


@router.post("/{user_id}/analyze")
async def analyze_member_performance(
    user_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """AI analysis of member performance — strengths, weaknesses, suggestions."""
    # Verify user exists
    user_result = await db.execute(select(User).where(User.id == user_id))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

    # Get stats and analyze
    stats = await get_member_stats(db, user_id=user_id, team_id=team_id)
    analysis = analyze_performance(stats)

    return {
        "user_id": user.id,
        "full_name": user.full_name,
        "analysis": analysis,
        "stats_summary": {
            "tasks_completed": stats["tasks"]["completed"],
            "completion_rate": stats["tasks"]["completion_rate"],
            "avg_report_score": stats["reports"]["avg_score"],
            "total_badges": stats["rewards"]["total_badges"],
        },
    }


@router.get("/{user_id}/contribution-grid")
async def contribution_grid(
    user_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: Optional[str] = None,
    year: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
):
    """Get GitHub-style contribution grid from real daily report data."""
    return await get_contribution_grid(db, user_id=user_id, team_id=team_id, year=year)


@router.get("/{user_id}/comparison")
async def member_comparison(
    user_id: str,
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Compare a member's stats against the team average."""
    await _verify_team_access(db, current_user.id, team_id)
    return await get_member_vs_team(db, user_id=user_id, team_id=team_id)


@router.post("/{user_id}/predict")
async def predict_task_completion(
    user_id: str,
    team_id: str,
    task_data: PredictionRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    db: AsyncSession = Depends(get_db),
):
    """Predict how long a member will take to complete a task based on historical data."""
    await _verify_team_access(db, current_user.id, team_id)
    return await predict_completion_time(db, user_id=user_id, team_id=team_id, task_data=task_data.model_dump())


@router.put("/{user_id}/notes")
async def update_member_notes(
    user_id: str,
    notes: NotesUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    _member: TeamMember = Depends(require_team_member),
    team_id: str = None,
    db: AsyncSession = Depends(get_db),
):
    """Update team leader notes about a member. Only OWNER or ADMIN can add notes."""
    if not team_id:
        raise HTTPException(status_code=400, detail="team_id parametresi zorunludur")

    # Check permission (must be owner or admin)
    role = await _get_user_role(db, current_user.id, team_id)
    if not role or role not in [TeamRole.OWNER, TeamRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Not ekleme yetkiniz yok (yalnızca Owner/Admin)")

    # Find the member
    member_result = await db.execute(
        select(TeamMember).where(
            and_(TeamMember.user_id == user_id, TeamMember.team_id == team_id)
        )
    )
    member = member_result.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Bu kullanıcı takımda bulunamadı")

    # Update notes
    from datetime import datetime, timezone
    notes_data = {
        "content": notes.content,
        "tags": notes.tags or [],
        "rating": notes.rating,
        "updated_by": current_user.id,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    member.notes = notes_data
    db.add(member)
    await db.commit()
    await db.refresh(member)

    return {
        "message": "Lider notları güncellendi",
        "user_id": user_id,
        "notes": member.notes,
    }


# ── Helper functions ─────────────────────────────────────────────

async def _verify_team_access(db: AsyncSession, user_id: str, team_id: str):
    """Verify that the user is a member of the team."""
    result = await db.execute(
        select(TeamMember).where(
            and_(TeamMember.user_id == user_id, TeamMember.team_id == team_id)
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")


async def _get_user_role(db: AsyncSession, user_id: str, team_id: str) -> Optional[TeamRole]:
    """Get a user's role in a team."""
    result = await db.execute(
        select(TeamMember.role).where(
            and_(TeamMember.user_id == user_id, TeamMember.team_id == team_id)
        )
    )
    return result.scalar_one_or_none()
