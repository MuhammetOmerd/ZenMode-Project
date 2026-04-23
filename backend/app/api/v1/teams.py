"""
Teams (Workspaces) API Routes
"""
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis_utils import invalidate_admin_stats_cache
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.team import TeamRole, TeamMember
from app.models.column import Column
from app.schemas.team import (
    TeamCreate, TeamUpdate, TeamResponse, TeamDetailResponse,
    TeamMemberResponse, AddMemberRequest, UpdateMemberRoleRequest,
)
import app.crud.team as crud_team

router = APIRouter()


# ──────────────────────────────────────────────
# Team endpoints
# ──────────────────────────────────────────────

@router.get("", response_model=List[TeamDetailResponse])
async def list_teams(
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """List all teams for the current user with member counts."""
    teams = await crud_team.get_user_teams(db=db, user_id=current_user.id)
    return [
        TeamDetailResponse(
            id=t.id,
            name=t.name,
            description=t.description,
            industry=t.industry,
            owner_id=t.owner_id,
            created_at=t.created_at,
            updated_at=t.updated_at,
            member_count=len(t.members),
            members=[],
        )
        for t in teams
    ]


@router.post("", response_model=TeamResponse, status_code=status.HTTP_201_CREATED)
async def create_team(
    team_data: TeamCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Create a new team/workspace and seed default columns."""
    team = await crud_team.create_team(db=db, team_in=team_data, owner_id=current_user.id)

    # Seed 4 default kanban columns.
    # flush() after each add() prevents SQLAlchemy from batching them into a single
    # insertmanyvalues statement, which causes asyncpg UUID sentinel mismatch errors.
    for pos, title in enumerate(["Yapılacaklar", "Devam Ediyor", "İncelemede", "Tamamlandı"]):
        db.add(Column(team_id=team.id, title=title, position=pos))
        await db.flush()
    await db.commit()
    await db.refresh(team)

    invalidate_admin_stats_cache(background_tasks)

    return team


@router.get("/{team_id}", response_model=TeamDetailResponse)
async def get_team(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Get team details with member list."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role:
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")

    team = await crud_team.get_team(db=db, team_id=team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Takım bulunamadı")

    members = await crud_team.get_team_members(db=db, team_id=team_id)
    member_count = len(members)

    member_responses = []
    for m in members:
        member_responses.append(TeamMemberResponse(
            id=m.id,
            user_id=m.user_id,
            team_id=m.team_id,
            role=m.role.value if isinstance(m.role, TeamRole) else m.role,
            created_at=m.created_at,
            full_name=m.user.full_name if m.user else None,
            email=m.user.email if m.user else None,
        ))

    return TeamDetailResponse(
        id=team.id,
        name=team.name,
        description=team.description,
        industry=team.industry,
        owner_id=team.owner_id,
        created_at=team.created_at,
        updated_at=team.updated_at,
        member_count=member_count,
        members=member_responses,
    )


@router.patch("/{team_id}", response_model=TeamResponse)
async def update_team(
    team_id: str,
    team_in: TeamUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Update team details (OWNER or ADMIN only)."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role or role not in [TeamRole.OWNER, TeamRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bu işlem için yetkiniz yok")

    team = await crud_team.get_team(db=db, team_id=team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Takım bulunamadı")

    return await crud_team.update_team(db=db, db_team=team, team_in=team_in)


@router.get("/{team_id}/non-members")
async def list_non_members(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
) -> List[dict]:
    """Return all registered users who are NOT yet members of this team.
    Only accessible by team owners and admins."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role or role not in [TeamRole.OWNER, TeamRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Bu işlem için yetkiniz yok")

    # Get IDs of current team members
    result = await db.execute(
        select(TeamMember.user_id).where(TeamMember.team_id == team_id)
    )
    member_ids = set(result.scalars().all())

    # Get all users NOT in that set
    result = await db.execute(select(User).where(User.is_active == True))
    all_users = result.scalars().all()

    return [
        {"id": u.id, "full_name": u.full_name, "email": u.email}
        for u in all_users
        if u.id not in member_ids
    ]


@router.delete("/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_team(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Delete a team (OWNER only)."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role or role != TeamRole.OWNER:
        raise HTTPException(status_code=403, detail="Takımı sadece sahibi silebilir")

    team = await crud_team.get_team(db=db, team_id=team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Takım bulunamadı")

    await crud_team.delete_team(db=db, team_id=team_id)

    invalidate_admin_stats_cache(background_tasks)


# ──────────────────────────────────────────────
# Member management endpoints
# ──────────────────────────────────────────────

@router.get("/{team_id}/members", response_model=List[TeamMemberResponse])
async def list_members(
    team_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """List all members of a team."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role:
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")

    members = await crud_team.get_team_members(db=db, team_id=team_id)
    return [
        TeamMemberResponse(
            id=m.id,
            user_id=m.user_id,
            team_id=m.team_id,
            role=m.role.value if isinstance(m.role, TeamRole) else m.role,
            created_at=m.created_at,
            full_name=m.user.full_name if m.user else None,
            email=m.user.email if m.user else None,
        )
        for m in members
    ]


@router.post("/{team_id}/members", response_model=TeamMemberResponse, status_code=status.HTTP_201_CREATED)
async def add_member(
    team_id: str,
    body: AddMemberRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Add a member to a team by email (OWNER or ADMIN only)."""
    # Permission check
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role or role not in [TeamRole.OWNER, TeamRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Üye ekleme yetkiniz yok")

    # Team exists?
    team = await crud_team.get_team(db=db, team_id=team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Takım bulunamadı")

    # Find user by email
    target_user = await crud_team.get_user_by_email(db=db, email=body.email)
    if not target_user:
        raise HTTPException(status_code=404, detail="Bu email adresiyle kayıtlı kullanıcı bulunamadı")

    # Already a member?
    existing_role = await crud_team.get_user_role_in_team(db=db, user_id=target_user.id, team_id=team_id)
    if existing_role:
        raise HTTPException(status_code=409, detail="Bu kullanıcı zaten takım üyesi")

    # Validate role
    try:
        member_role = TeamRole(body.role)
    except ValueError:
        raise HTTPException(status_code=400, detail="Geçersiz rol. Seçenekler: owner, admin, member")

    # Cannot add another owner
    if member_role == TeamRole.OWNER:
        raise HTTPException(status_code=400, detail="Bir takımın sadece bir sahibi olabilir")

    member = await crud_team.add_member(db=db, team_id=team_id, user_id=target_user.id, role=member_role)
    return TeamMemberResponse(
        id=member.id,
        user_id=member.user_id,
        team_id=member.team_id,
        role=member.role.value if isinstance(member.role, TeamRole) else member.role,
        created_at=member.created_at,
        full_name=target_user.full_name,
        email=target_user.email,
    )


@router.delete("/{team_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_member(
    team_id: str,
    user_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Remove a member from a team (OWNER or ADMIN only). Cannot remove the owner."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role or role not in [TeamRole.OWNER, TeamRole.ADMIN]:
        raise HTTPException(status_code=403, detail="Üye çıkarma yetkiniz yok")

    # Cannot remove the owner
    target_role = await crud_team.get_user_role_in_team(db=db, user_id=user_id, team_id=team_id)
    if not target_role:
        raise HTTPException(status_code=404, detail="Bu kullanıcı takımda değil")
    if target_role == TeamRole.OWNER:
        raise HTTPException(status_code=400, detail="Takım sahibi çıkarılamaz")

    await crud_team.remove_member(db=db, team_id=team_id, user_id=user_id)


@router.patch("/{team_id}/members/{user_id}/role", response_model=TeamMemberResponse)
async def change_member_role(
    team_id: str,
    user_id: str,
    body: UpdateMemberRoleRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Change a member's role (OWNER only)."""
    role = await crud_team.get_user_role_in_team(db=db, user_id=current_user.id, team_id=team_id)
    if not role or role != TeamRole.OWNER:
        raise HTTPException(status_code=403, detail="Rol değiştirme yetkisi sadece takım sahibinde")

    try:
        new_role = TeamRole(body.role)
    except ValueError:
        raise HTTPException(status_code=400, detail="Geçersiz rol. Seçenekler: admin, member")

    if new_role == TeamRole.OWNER:
        raise HTTPException(status_code=400, detail="Sahiplik transfer edilemez")

    member = await crud_team.update_member_role(db=db, team_id=team_id, user_id=user_id, new_role=new_role)
    if not member:
        raise HTTPException(status_code=404, detail="Bu kullanıcı takımda değil")

    return TeamMemberResponse(
        id=member.id,
        user_id=member.user_id,
        team_id=member.team_id,
        role=member.role.value if isinstance(member.role, TeamRole) else member.role,
        created_at=member.created_at,
        full_name=member.user.full_name if member.user else None,
        email=member.user.email if member.user else None,
    )
