"""
AI API — migrated from teamai-server/routes/ai.js
"""
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.data.data_store import get_table

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=5000)


class AnalyzeRequest(BaseModel):
    type: Optional[str] = "workflow"


# ── Routes ───────────────────────────────────────────────────────

@router.post("/chat")
async def ai_chat(body: ChatRequest):
    response_text = (
        "Yapay zeka asistanı şu anda proje geliştirme aşaması nedeniyle "
        "devre dışı bırakılmıştır. Ancak tüm verileriniz ve sistem akışınız "
        "stabil şekilde ilerlemektedir."
    )
    return {"response": response_text}


@router.post("/analyze")
async def ai_analyze(body: AnalyzeRequest):
    valid_types = ("risk", "workflow", "health", "workload", "general")
    analysis_type = body.type if body.type in valid_types else "workflow"

    insights_table = get_table("ai_insights")
    insights_list = sorted(
        [i for i in insights_table if i.get("context") == analysis_type],
        key=lambda i: i.get("created_at", ""),
        reverse=True,
    )[:3]

    if not insights_list:
        insights_list = [
            {"title": "Verimlilik Optimi", "description": "Ekip hızı son iki haftada %15 artış gösterdi."},
            {"title": "Risk Analizi", "description": "Mevcut darboğazlar kontrol altında, ek bir risk öngörülmüyor."},
            {"title": "İş Yükü Dağılımı", "description": "Kapasite kullanımı optimal seviyede."},
        ]

    return {"source": "mock", "insights": insights_list}
