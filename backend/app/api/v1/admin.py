"""
Admin-only endpoints — protected by require_superuser dependency.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.dependencies import require_superuser
from app.models.user import User
from app.models.team import Team
from app.models.task import Task

router = APIRouter()


@router.get("/stats")
async def admin_stats(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Return high-level platform statistics for the admin dashboard."""
    total_users = (await db.execute(select(func.count(User.id)))).scalar() or 0
    total_teams = (await db.execute(select(func.count(Team.id)))).scalar() or 0
    total_tasks = (await db.execute(select(func.count(Task.id)))).scalar() or 0
    superuser_count = (
        await db.execute(select(func.count(User.id)).where(User.is_superuser == True))
    ).scalar() or 0

    return {
        "total_users": total_users,
        "total_teams": total_teams,
        "total_tasks": total_tasks,
        "superuser_count": superuser_count,
    }


@router.get("/users")
async def admin_list_users(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """List all users with their superuser status."""
    result = await db.execute(
        select(User).order_by(User.created_at.desc())
    )
    users = result.scalars().all()

    return [
        {
            "id": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "is_active": u.is_active,
            "is_superuser": u.is_superuser,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]


@router.patch("/users/{user_id}/toggle-superuser")
async def toggle_superuser(
    user_id: str,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Toggle the is_superuser flag for a given user."""
    if str(admin.id) == user_id:
        raise HTTPException(
            status_code=400,
            detail="Kendi superuser durumunuzu değiştiremezsiniz",
        )

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

    user.is_superuser = not user.is_superuser
    db.add(user)
    await db.commit()
    await db.refresh(user)

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "is_superuser": user.is_superuser,
    }
