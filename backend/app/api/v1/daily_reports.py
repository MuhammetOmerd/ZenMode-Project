"""
Daily Reports API Routes - End-of-Day Evaluation Module (Gün Sonu Değerlendirme)
"""
from typing import Annotated, List, Optional
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.daily_report import DailyReport
from app.models.team import TeamMember
from app.schemas.daily_report import DailyReportCreate, DailyReportResponse
from app.services.ai_service import analyze_report

router = APIRouter()


@router.get("", response_model=List[DailyReportResponse])
async def list_daily_reports(
    current_user: Annotated[User, Depends(get_current_user)],
    team_id: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: AsyncSession = Depends(get_db),
):
    """List daily reports with optional filters."""
    filters = [DailyReport.user_id == current_user.id]

    if team_id:
        filters.append(DailyReport.team_id == team_id)
    if start_date:
        filters.append(DailyReport.report_date >= start_date)
    if end_date:
        filters.append(DailyReport.report_date <= end_date)

    query = (
        select(DailyReport)
        .where(and_(*filters))
        .order_by(DailyReport.report_date.desc())
    )
    result = await db.execute(query)
    reports = result.scalars().all()
    return reports


@router.post("", response_model=DailyReportResponse, status_code=status.HTTP_201_CREATED)
async def submit_daily_report(
    report_data: DailyReportCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Submit a daily report.
    AI analysis is performed synchronously and the result is stored with the report.
    """
    # Verify the caller is a member of the target team before writing
    membership = await db.execute(
        select(TeamMember).where(
            TeamMember.team_id == report_data.team_id,
            TeamMember.user_id == current_user.id,
        )
    )
    if membership.scalar_one_or_none() is None:
        raise HTTPException(status_code=403, detail="Bu takıma erişim yetkiniz yok")

    # Check for duplicate report on the same date & team
    existing = await db.execute(
        select(DailyReport).where(
            and_(
                DailyReport.user_id == current_user.id,
                DailyReport.team_id == report_data.team_id,
                DailyReport.report_date == report_data.report_date,
            )
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bu tarih ve takım için zaten rapor gönderilmiş",
        )

    # Run AI analysis
    analysis = await analyze_report(
        summary=report_data.summary,
        tasks_completed=report_data.tasks_completed,
    )

    # Create report
    report = DailyReport(
        user_id=current_user.id,
        team_id=report_data.team_id,
        report_date=report_data.report_date,
        summary=report_data.summary,
        tasks_completed=report_data.tasks_completed,
        ai_score=analysis.get("score"),
        ai_feedback=analysis.get("feedback"),
        missing_details=analysis.get("missing_details"),
        submitted_at=datetime.now(timezone.utc),
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return report


@router.get("/{report_id}", response_model=DailyReportResponse)
async def get_daily_report(
    report_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """Get daily report details with AI feedback."""
    result = await db.execute(
        select(DailyReport).where(
            and_(
                DailyReport.id == report_id,
                DailyReport.user_id == current_user.id,
            )
        )
    )
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rapor bulunamadı",
        )
    return report


@router.post("/{report_id}/validate")
async def validate_report_with_ai(
    report_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db),
):
    """
    Trigger AI re-validation on an existing report.
    Re-analyzes the report content and updates the AI fields.
    """
    result = await db.execute(
        select(DailyReport).where(
            and_(
                DailyReport.id == report_id,
                DailyReport.user_id == current_user.id,
            )
        )
    )
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rapor bulunamadı",
        )

    # Re-run AI analysis
    analysis = await analyze_report(
        summary=report.summary,
        tasks_completed=report.tasks_completed,
    )

    report.ai_score = analysis.get("score")
    report.ai_feedback = analysis.get("feedback")
    report.missing_details = analysis.get("missing_details")

    db.add(report)
    await db.commit()
    await db.refresh(report)

    return {
        "message": "Rapor başarıyla tekrar değerlendirildi",
        "report_id": report.id,
        "ai_score": report.ai_score,
        "ai_feedback": report.ai_feedback,
        "missing_details": report.missing_details,
    }
