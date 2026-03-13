"""
Profiles API Routes - Team Member Profile Module (Ekip Üye Profili Çıkarma)
"""
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from pydantic import BaseModel

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.team import TeamMember, TeamRole
from app.services.profile_service import get_member_stats, analyze_performance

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


# ── Endpoints ────────────────────────────────────────────────────

@router.get("", response_model=List[MemberProfileSummary])
async def list_team_profiles(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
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


@router.put("/{user_id}/notes")
async def update_member_notes(
    user_id: str,
    notes: NotesUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: str = None,
    db: AsyncSession = Depends(get_db),
):
    """Update team leader notes about a member. Only OWNER or ADMIN can add notes."""
    if not team_id:
        raise HTTPException(status_code=400, detail="team_id parametresi zorunludur")

    # Check permission (must be owner or admin)
    leader_result = await db.execute(
        select(TeamMember.role).where(
            and_(TeamMember.user_id == current_user.id, TeamMember.team_id == team_id)
        )
    )
    leader_role = leader_result.scalar_one_or_none()
    if not leader_role or leader_role not in [TeamRole.OWNER, TeamRole.ADMIN]:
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
