"""
Daily Reports API Routes - Placeholder for End-of-Day Evaluation Module
"""
import uuid
from typing import Annotated, List, Dict, Any
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.daily_report import DailyReportCreate, DailyReportResponse

router = APIRouter()

# In-Memory Storage for Daily Reports
MOCK_REPORTS: Dict[str, dict] = {}

class SmartFillRequest(BaseModel):
    draft: str


@router.get("/", response_model=List[DailyReportResponse])
async def list_daily_reports(
    team_id: str = None,
    start_date: date = None,
    end_date: date = None,
    db: AsyncSession = Depends(get_db)
):
    """List daily reports with optional filters (In-Memory)."""
    return list(MOCK_REPORTS.values())


@router.post("/", response_model=DailyReportResponse, status_code=status.HTTP_201_CREATED)
async def submit_daily_report(
    report_data: DailyReportCreate,
    db: AsyncSession = Depends(get_db)
):
    """Submit a daily report - AI will analyze and provide feedback (In-Memory)."""
    report_id = str(uuid.uuid4())
    
    # Simple Mock AI Logic
    ai_score = 85.0
    if report_data.summary and len(report_data.summary) > 50:
        ai_score = 95.0
        
    mock_report = {
        "id": report_id,
        "user_id": "local_test_user_id",
        "team_id": report_data.team_id or "default_team",
        "report_date": report_data.report_date,
        "summary": report_data.summary,
        "tasks_completed": report_data.tasks_completed,
        "ai_score": ai_score,
        "ai_feedback": {
            "clarity": 9,
            "impact": 8,
            "collaboration": 9,
        },
        "missing_details": {"suggestions": ["Quantify impact", "Add metric links"]},
        "submitted_at": datetime.utcnow(),
        "created_at": datetime.utcnow()
    }
    
    MOCK_REPORTS[report_id] = mock_report
    return mock_report


@router.get("/{report_id}", response_model=DailyReportResponse)
async def get_daily_report(
    report_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get daily report details with AI feedback."""
    if report_id not in MOCK_REPORTS:
        raise HTTPException(status_code=404, detail="Report not found")
    return MOCK_REPORTS[report_id]


@router.post("/smart-fill")
async def smart_fill_report(
    request: SmartFillRequest,
    db: AsyncSession = Depends(get_db)
):
    """Simulate AI automatically improving a draft report."""
    if not request.draft or len(request.draft.strip()) < 5:
        enhanced = "I worked on the Q3 Marketing Dashboard backend API today. I specifically optimized the user fetch query, reducing load time by 150ms. Collaborated with the Design team on the schema design."
    else:
        enhanced = request.draft + "\n\n(AI Enhanced): Successfully deployed to staging. Testing confirms a 20% reduction in API latency. Discussed schema changes with @Team and achieved consensus."
    
    return {"enhanced_draft": enhanced}
