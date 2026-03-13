"""
Risk API — migrated from teamai-server/routes/risk.js
"""
import random
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class ScenarioCreate(BaseModel):
    type: str = Field(..., pattern="^(optimistic|realistic|pessimistic)$")
    name: str = Field(..., min_length=1, max_length=200)
    estimated_end: Optional[str] = None
    cost_diff: Optional[str] = None
    confidence: Optional[int] = Field(0, ge=0, le=100)
    is_active: Optional[bool] = False
    dot_color: Optional[str] = "bg-zinc-400"


class ScenarioUpdate(BaseModel):
    type: Optional[str] = None
    name: Optional[str] = None
    estimated_end: Optional[str] = None
    cost_diff: Optional[str] = None
    confidence: Optional[int] = Field(None, ge=0, le=100)
    is_active: Optional[bool] = None
    dot_color: Optional[str] = None


# ── Routes ───────────────────────────────────────────────────────

@router.get("/stats")
async def risk_stats():
    return get_table("risk_stats")


@router.get("/timeline")
async def risk_timeline():
    timeline = get_table("risk_timeline")
    return sorted(list(timeline), key=lambda t: t.get("position", 0))


@router.get("/heatmap")
async def risk_heatmap():
    heatmap = get_table("risk_heatmap")
    return sorted(list(heatmap), key=lambda h: h.get("position", 0))


@router.get("/scenarios")
async def risk_scenarios():
    return get_table("risk_scenarios")


@router.get("/suggestions")
async def risk_suggestions():
    return [s for s in get_table("ai_suggestions") if s.get("context") == "risk"]


@router.post("/scenarios", status_code=201)
async def create_scenario(body: ScenarioCreate):
    scenarios = get_table("risk_scenarios")

    new_scenario = {
        "id": get_next_id("risk_scenarios"),
        "type": body.type,
        "name": body.name,
        "estimated_end": body.estimated_end,
        "cost_diff": body.cost_diff,
        "confidence": body.confidence or 0,
        "is_active": 1 if body.is_active else 0,
        "dot_color": body.dot_color or "bg-zinc-400",
    }

    scenarios.append(new_scenario)
    save_data()
    return new_scenario


@router.put("/scenarios/{scenario_id}")
async def update_scenario(scenario_id: str, body: ScenarioUpdate):
    scenarios = get_table("risk_scenarios")
    idx = find_index(scenarios, scenario_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Senaryo bulunamadı.")

    if body.type is not None and body.type not in ("optimistic", "realistic", "pessimistic"):
        raise HTTPException(status_code=400, detail=f"Geçersiz tip: '{body.type}'")

    updates = body.model_dump(exclude_unset=True)
    if "is_active" in updates:
        updates["is_active"] = 1 if updates["is_active"] else 0
    scenarios[idx] = {**scenarios[idx], **updates}
    save_data()
    return scenarios[idx]


@router.delete("/scenarios/{scenario_id}")
async def delete_scenario(scenario_id: str):
    scenarios = get_table("risk_scenarios")
    idx = find_index(scenarios, scenario_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Senaryo bulunamadı.")
    scenarios.pop(idx)
    save_data()
    return {"success": True, "message": "Senaryo silindi."}


@router.post("/simulate")
async def simulate():
    def rand(mn, mx):
        return random.uniform(mn, mx)

    def clamp(v, mn, mx):
        return max(mn, min(mx, v))

    stats = get_table("risk_stats")
    timeline = get_table("risk_timeline")
    scenarios = get_table("risk_scenarios")
    heatmap = get_table("risk_heatmap")

    stat_changes = []
    for stat in stats:
        new_value = stat["value"]

        if stat["key"] == "ai_confidence":
            numeric_old = float(stat["value"].replace("%", ""))
            numeric_new = clamp(numeric_old + rand(-5, 5), 60, 99.9)
            new_value = f"{numeric_new:.1f}%"
            diff = numeric_new - numeric_old
            stat["value"] = new_value
            stat["trend"] = f"{'+' if diff >= 0 else ''}{diff:.1f}%"
            stat["trend_up"] = 1 if diff >= 0 else 0

        elif stat["key"] == "team_velocity":
            numeric_old = int(stat["value"])
            numeric_new = clamp(round(numeric_old + rand(-10, 10)), 20, 80)
            new_value = str(numeric_new)
            diff = numeric_new - numeric_old
            stat["value"] = new_value
            stat["trend"] = "İstikrarlı" if diff == 0 else (f"+{diff} pts" if diff > 0 else f"{diff} pts")
            stat["trend_up"] = 1 if diff >= 0 else 0

        elif stat["key"] == "risk_index":
            levels = ["Çok Düşük", "Düşük", "Orta", "Yüksek", "Kritik"]
            colors = ["Güvenli Bölge", "Güvenli Bölge", "Dikkat", "Risk Alanı", "Tehlike"]
            i = random.randint(0, len(levels) - 1)
            new_value = levels[i]
            stat["value"] = new_value
            stat["trend"] = colors[i]
            stat["trend_up"] = 1 if i <= 2 else 0

        elif stat["key"] == "project_health":
            statuses = ["Kritik", "Düşük", "Orta", "İyi", "Optimum"]
            trends = ["Acil müdahale", "İyileştirme gerekli", "Stabil", "Darboğaz yok", "Darboğaz yok"]
            i = random.randint(0, len(statuses) - 1)
            new_value = statuses[i]
            stat["value"] = new_value
            stat["trend"] = trends[i]
            stat["trend_up"] = 1 if i >= 2 else 0

        stat_changes.append({"key": stat["key"], "title": stat.get("title"), "oldValue": stat["value"], "newValue": new_value})

    timeline_changes = []
    for item in timeline:
        old_val = item["value"]
        new_val = clamp(round(old_val + rand(-20, 20)), 10, 100)
        item["value"] = new_val
        timeline_changes.append({"label": item["label"], "oldValue": old_val, "newValue": new_val})

    for cell in heatmap:
        new_val = round(rand(0, 5), 1)
        if new_val < 1.0:
            color_class = "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
        elif new_val < 2.0:
            color_class = "bg-emerald-500/20 border border-emerald-500/30 text-emerald-300"
        elif new_val < 3.0:
            color_class = "bg-amber-500/10 border border-amber-500/20 text-amber-400"
        elif new_val < 3.5:
            color_class = "bg-amber-500/20 border border-amber-500/30 text-amber-300"
        elif new_val < 4.0:
            color_class = "bg-amber-500/30 border border-amber-500/40 text-amber-200"
        else:
            color_class = "bg-red-500/10 border border-red-500/20 text-red-500"
        cell["value"] = new_val
        cell["color_class"] = color_class

    scenario_changes = []
    for sc in scenarios:
        old_conf = sc["confidence"]
        new_conf = clamp(round(old_conf + rand(-15, 15)), 5, 99)
        sc["confidence"] = new_conf
        scenario_changes.append({"name": sc["name"], "type": sc["type"], "oldConfidence": old_conf, "newConfidence": new_conf})

    risk_stat = next((s for s in stats if s["key"] == "risk_index"), None)

    result = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "riskLevel": risk_stat["value"] if risk_stat else "Bilinmiyor",
        "statChanges": stat_changes,
        "timelineChanges": timeline_changes,
        "scenarioChanges": scenario_changes,
        "summary": f"Simülasyon başarıyla tamamlandı. {len(stat_changes)} metrik güncellendi, {len(scenario_changes)} senaryo yeniden hesaplandı.",
    }

    save_data()
    return result
