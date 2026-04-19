"""
AI Analysis Service for Daily Reports
Provides report analysis with OpenAI (if available) or rule-based fallback.
"""
import logging
from typing import Optional

from app.config import settings

logger = logging.getLogger(__name__)


async def analyze_report(
    summary: Optional[str],
    tasks_completed: Optional[dict],
) -> dict:
    """
    Analyze a daily report and return score, feedback, and missing details.

    Returns:
        {
            "score": float (0-100),
            "feedback": { "message": str, "suggestions": list[str] },
            "missing_details": { "items": list[str] }
        }
    """
    openai_key = settings.OPENAI_API_KEY
    if openai_key and openai_key != "your-openai-api-key-here" and openai_key.startswith("sk-"):
        try:
            return await _analyze_with_openai(summary, tasks_completed, openai_key)
        except Exception as e:
            logger.warning(f"OpenAI analysis failed, falling back to rule-based: {e}")

    return _analyze_rule_based(summary, tasks_completed)


async def _analyze_with_openai(
    summary: Optional[str],
    tasks_completed: Optional[dict],
    api_key: str,
) -> dict:
    """Use OpenAI GPT to analyze the report."""
    import openai

    client = openai.AsyncOpenAI(api_key=api_key)

    task_list_text = ""
    if tasks_completed:
        items = tasks_completed.get("items", [])
        if items:
            task_list_text = "\n".join(
                f"- {t.get('description', t.get('id', 'N/A'))}" for t in items
            )

    user_content = (
        f"Gün Sonu Raporu:\n"
        f"Özet: {summary or '(boş)'}\n"
        f"Tamamlanan Görevler:\n{task_list_text or '(yok)'}"
    )

    system_prompt = (
        "Sen bir proje yönetim asistanısın. Ekip üyelerinin gün sonu raporlarını analiz ediyorsun.\n"
        "Raporu değerlendir ve JSON formatında yanıt ver:\n"
        '{\n'
        '  "score": <0-100 arası puan>,\n'
        '  "feedback": {\n'
        '    "message": "<genel değerlendirme mesajı Türkçe>",\n'
        '    "suggestions": ["<öneri 1>", "<öneri 2>"]\n'
        '  },\n'
        '  "missing_details": {\n'
        '    "items": ["<eksik detay 1>", "<eksik detay 2>"]\n'
        '  }\n'
        '}\n\n'
        "Kurallar:\n"
        '- "Çalıştım" gibi yüzeysel ifadelere düşük puan ver\n'
        "- Detaylı açıklama, görev listesi ve saat bilgisi olursa yüksek puan ver\n"
        "- Rapor boşsa veya çok kısaysa 20'nin altında puan ver\n"
        "- Sadece JSON döndür, başka bir şey yazma"
    )

    response = await client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        temperature=0.3,
        max_tokens=500,
    )

    import json
    content = response.choices[0].message.content.strip()
    # Strip markdown code block if present
    if content.startswith("```"):
        content = content.split("\n", 1)[1]
        content = content.rsplit("```", 1)[0]
    return json.loads(content)


def _analyze_rule_based(
    summary: Optional[str],
    tasks_completed: Optional[dict],
) -> dict:
    """Rule-based fallback analysis when OpenAI is not available."""
    score = 0.0
    suggestions = []
    missing = []

    summary_text = (summary or "").strip()
    word_count = len(summary_text.split()) if summary_text else 0

    # --- Summary scoring ---
    if not summary_text:
        score += 0
        missing.append("Rapor özeti boş bırakılmış")
    elif word_count < 5:
        score += 10
        missing.append("Rapor özeti çok kısa, lütfen detaylandırın")
        suggestions.append("Bugün ne üzerinde çalıştığınızı birkaç cümle ile açıklayın")
    elif word_count < 20:
        score += 25
        suggestions.append("Daha fazla detay ekleyerek raporunuzu zenginleştirebilirsiniz")
    elif word_count < 50:
        score += 40
    else:
        score += 50

    # Check for vague expressions
    vague_words = ["çalıştım", "yaptım", "baktım", "uğraştım", "ilgilendim"]
    has_vague = any(w in summary_text.lower() for w in vague_words)
    if has_vague and word_count < 20:
        score -= 10
        suggestions.append(
            "\"Çalıştım\" gibi genel ifadeler yerine ne üzerinde çalıştığınızı spesifik olarak belirtin"
        )

    # --- Task list scoring ---
    task_items = []
    if tasks_completed:
        task_items = tasks_completed.get("items", [])

    if not task_items:
        missing.append("Tamamlanan görev listesi eklenmemiş")
        suggestions.append("Bugün tamamladığınız görevleri listeye ekleyin")
    elif len(task_items) < 2:
        score += 15
        suggestions.append("Gün boyunca üzerinde çalıştığınız tüm görevleri eklemeyi deneyin")
    else:
        score += 30

    # Check task descriptions
    tasks_with_desc = sum(
        1 for t in task_items
        if t.get("description") and len(t["description"]) > 10
    )
    if task_items and tasks_with_desc < len(task_items):
        missing.append("Bazı görevlerin açıklaması eksik veya çok kısa")

    # --- Time info scoring ---
    has_time_info = any(
        t.get("duration") or t.get("start_time") or t.get("end_time")
        for t in task_items
    )
    if task_items and not has_time_info:
        missing.append("Görevler için süre bilgisi eklenmemiş")
        suggestions.append("Görevleriniz için harcanan süre bilgisini eklemeniz önerilir")
    elif has_time_info:
        score += 20

    # Clamp score
    score = max(0, min(100, score))

    # Generate feedback message
    if score >= 80:
        message = "Harika bir rapor! Detaylı ve kapsamlı bir gün sonu değerlendirmesi yazmışsınız."
    elif score >= 60:
        message = "İyi bir rapor, ancak biraz daha detaylandırılabilir."
    elif score >= 40:
        message = "Rapor orta düzeyde. Daha fazla ayrıntı eklemeniz önerilir."
    elif score >= 20:
        message = "Raporun detayları yetersiz. Lütfen neler yaptığınızı açıkça belirtin."
    else:
        message = "Rapor çok yetersiz. Lütfen bugün ne üzerinde çalıştığınızı detaylı bir şekilde yazın."

    return {
        "score": round(score, 1),
        "feedback": {
            "message": message,
            "suggestions": suggestions,
        },
        "missing_details": {
            "items": missing,
        },
    }
