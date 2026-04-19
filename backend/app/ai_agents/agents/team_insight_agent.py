"""
Team Insight Agent — takımın anlık görev verisini analiz eder,
Türkçe özet + öneriler üretir.
"""
from typing import List, Optional
from pydantic import BaseModel, Field
from langchain_core.prompts import ChatPromptTemplate
from app.ai_agents.core.llm_provider import get_llm


class TeamInsightOutput(BaseModel):
    summary: str = Field(..., description="Takımın genel durumunu özetleyen 2-3 cümle.")
    insights: List[str] = Field(
        default_factory=list,
        description="Takıma özgü tespitler listesi. Her madde tek cümle."
    )
    recommendations: List[str] = Field(
        default_factory=list,
        description="Yapay zekanın önerdiği somut aksiyon adımları. Her madde tek cümle."
    )
    health_score: int = Field(
        ...,
        description="Takımın sağlık skoru 0-100 arasında.",
        ge=0,
        le=100
    )
    risk_level: str = Field(
        ...,
        description="'low', 'medium', 'high', 'critical' seçeneklerinden biri."
    )


async def generate_team_insight(
    total_tasks: int,
    done_tasks: int,
    in_progress_tasks: int,
    high_priority_tasks: int,
    overloaded_members: List[dict],
    bottleneck_columns: List[dict],
    team_name: Optional[str] = None,
) -> TeamInsightOutput:
    """
    Takım verilerini alır, GPT-4o-mini ile analiz eder, yapılandırılmış özet döner.
    """
    llm = get_llm(temperature=0.4)
    structured_llm = llm.with_structured_output(TeamInsightOutput)

    bottleneck_str = ", ".join(
        [f"{b['column_title']} ({b['task_count']} görev)" for b in bottleneck_columns]
    ) if bottleneck_columns else "Tespit edilmedi"

    overload_str = ", ".join(
        [f"Üye #{m['user_id']} ({m['active_tasks']} aktif görev)" for m in overloaded_members]
    ) if overloaded_members else "Yok"

    completion_rate = round(done_tasks / total_tasks * 100) if total_tasks > 0 else 0

    prompt = ChatPromptTemplate.from_messages([
        (
            "system",
            "Sen deneyimli bir Agile takım koçusun. Sana verilen takım verileri üzerinden "
            "Türkçe olarak somut, uygulanabilir öngörüler ve tavsiyeler üretmekle görevlisin. "
            "Cevapların net, kısa ve aksiyon odaklı olmalı. Klişe cümlelerden kaçın."
        ),
        (
            "human",
            """Aşağıdaki takım verileri var. Lütfen analiz et:

Takım Adı: {team_name}
Toplam Görev: {total_tasks}
Tamamlanan Görev: {done_tasks} (%{completion_rate})
Devam Eden Görev: {in_progress_tasks}
Yüksek Öncelikli Bekleyen Görev: {high_priority_tasks}
Aşırı Yüklü Üyeler: {overload_str}
Darboğaz Noktaları (yığılan kolonlar): {bottleneck_str}

Bu verilere dayanarak takımın genel durumu, dikkat çekici tespitler ve yapılması gereken aksiyonları belirt."""
        )
    ])

    chain = prompt | structured_llm

    result: TeamInsightOutput = await chain.ainvoke({
        "team_name": team_name or "ZenTeam",
        "total_tasks": total_tasks,
        "done_tasks": done_tasks,
        "completion_rate": completion_rate,
        "in_progress_tasks": in_progress_tasks,
        "high_priority_tasks": high_priority_tasks,
        "overload_str": overload_str,
        "bottleneck_str": bottleneck_str,
    })

    return result
