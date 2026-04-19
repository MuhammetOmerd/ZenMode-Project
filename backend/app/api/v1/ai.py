# backend/app/api/v1/ai.py
"""AI Suggestions API — scoped to a team."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.ai_suggestion import AiSuggestion

router = APIRouter()


class SuggestionCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=300)
    description: Optional[str] = None
    impact: Optional[str] = None
    recommendation: Optional[str] = None


def _out(s: AiSuggestion) -> dict:
    return {
        "id": s.id, "title": s.title, "description": s.description,
        "impact": s.impact, "recommendation": s.recommendation,
        "created_at": s.created_at.isoformat(),
    }


@router.get("/suggestions")
async def list_suggestions(team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(AiSuggestion).where(AiSuggestion.team_id == team_id).order_by(AiSuggestion.created_at.desc()))
    return [_out(s) for s in r.scalars().all()]


@router.post("/suggestions", status_code=201)
async def create_suggestion(team_id: str, body: SuggestionCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    s = AiSuggestion(team_id=team_id, **body.model_dump())
    db.add(s)
    await db.commit()
    await db.refresh(s)
    return _out(s)


@router.delete("/suggestions/{suggestion_id}", status_code=204)
async def delete_suggestion(suggestion_id: str, team_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(AiSuggestion).where(AiSuggestion.id == suggestion_id, AiSuggestion.team_id == team_id))
    s = r.scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Öneri bulunamadı")
    await db.delete(s)
    await db.commit()
