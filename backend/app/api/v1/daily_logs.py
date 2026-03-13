from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from datetime import date
from uuid import UUID

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.daily_log import DailyLog
from app.schemas.daily_log import DailyLogCreate, DailyLogUpdate, DailyLogResponse

router = APIRouter()

@router.post("/", response_model=DailyLogResponse, status_code=status.HTTP_201_CREATED)
async def create_daily_log(
    *,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    log_in: DailyLogCreate,
) -> DailyLog:
    """
    Create new daily log entry.
    """
    new_log = DailyLog(
        **log_in.model_dump(),
        user_id=current_user.id
    )
    db.add(new_log)
    await db.commit()
    await db.refresh(new_log)
    return new_log


@router.get("/", response_model=List[DailyLogResponse])
async def get_daily_logs(
    target_date: date,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[DailyLog]:
    """
    Get daily logs for the current user for a specific date.
    """
    query = select(DailyLog).where(
        DailyLog.user_id == current_user.id,
        DailyLog.date == target_date
    ).order_by(DailyLog.created_at)
    
    result = await db.execute(query)
    logs = result.scalars().all()
    return logs


@router.put("/{log_id}", response_model=DailyLogResponse)
async def update_daily_log(
    *,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    log_id: UUID,
    log_in: DailyLogUpdate,
) -> DailyLog:
    """
    Update a daily log entry.
    """
    # Verify log exists and belongs to user
    query = select(DailyLog).where(
        DailyLog.id == str(log_id),
        DailyLog.user_id == current_user.id
    )
    result = await db.execute(query)
    log = result.scalar_one_or_none()
    
    if not log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily log not found or not enough permissions"
        )
        
    update_data = log_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(log, field, value)
        
    db.add(log)
    await db.commit()
    await db.refresh(log)
    
    return log


@router.delete("/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_daily_log(
    *,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    log_id: UUID,
) -> None:
    """
    Delete a daily log entry.
    """
    query = select(DailyLog).where(
        DailyLog.id == str(log_id),
        DailyLog.user_id == current_user.id
    )
    result = await db.execute(query)
    log = result.scalar_one_or_none()
    
    if not log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily log not found or not enough permissions"
        )
        
    await db.delete(log)
    await db.commit()
