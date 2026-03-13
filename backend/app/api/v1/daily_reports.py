"""
Daily Reports API Routes - Placeholder for End-of-Day Evaluation Module
"""
from typing import Annotated, List
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.schemas.daily_report import DailyReportCreate, DailyReportResponse

router = APIRouter()


@router.get("/", response_model=List[DailyReportResponse])
async def list_daily_reports(
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: str = None,
    start_date: date = None,
    end_date: date = None,
    db: AsyncSession = Depends(get_db)
):
    """List daily reports with optional filters."""
    # TODO: Implement - Gün Sonu Değerlendirme Modülü
    return []


@router.post("/", response_model=DailyReportResponse, status_code=status.HTTP_201_CREATED)
async def submit_daily_report(
    report_data: DailyReportCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Submit a daily report - AI will analyze and provide feedback."""
    # TODO: Implement with AI analysis
    # AI şunları yapacak:
    # - Eksik detayları tespit et
    # - Puanlama yap
    # - İyileştirme önerileri sun
    raise HTTPException(status_code=501, detail="Not implemented yet")


@router.get("/{report_id}", response_model=DailyReportResponse)
async def get_daily_report(
    report_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Get daily report details with AI feedback."""
    # TODO: Implement
    raise HTTPException(status_code=501, detail="Not implemented yet")


@router.post("/{report_id}/validate")
async def validate_report_with_ai(
    report_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Trigger AI validation on a report."""
    # TODO: Implement AI validation
    # "Çalıştım" gibi yüzeysel ifadeleri tespit et
    # Detaylı bilgi iste
    raise HTTPException(status_code=501, detail="Not implemented yet")
