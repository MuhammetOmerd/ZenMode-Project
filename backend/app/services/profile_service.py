"""
Profile Analysis Service
Generates member performance profiles from task, report, and reward data.
"""
from typing import Optional
from datetime import datetime, timezone

from sqlalchemy import select, func, and_, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task, TaskStatus, TaskPriority
from app.models.daily_report import DailyReport
from app.models.reward import Reward
from app.models.daily_log import DailyLog


async def get_member_stats(db: AsyncSession, user_id: str, team_id: Optional[str] = None) -> dict:
    """
    Collect raw statistics for a team member.
    Returns task counts, completion rates, average scores, badge counts, etc.
    """
    # ── Task statistics ──────────────────────────────────────────────
    task_filters = [Task.assignee_id == user_id]
    if team_id:
        task_filters.append(Task.team_id == team_id)

    task_result = await db.execute(
        select(
            func.count(Task.id).label("total_tasks"),
            func.count(case((Task.status == TaskStatus.COMPLETED, 1))).label("completed_tasks"),
            func.count(case((Task.status == TaskStatus.IN_PROGRESS, 1))).label("in_progress_tasks"),
            func.avg(Task.difficulty_level).label("avg_difficulty"),
            func.avg(
                case(
                    (
                        and_(
                            Task.status == TaskStatus.COMPLETED,
                            Task.difficulty_level != None,  # noqa: E711
                        ),
                        Task.difficulty_level,
                    )
                )
            ).label("avg_completed_difficulty"),
        ).where(and_(*task_filters))
    )
    task_row = task_result.one()

    total_tasks = task_row.total_tasks or 0
    completed_tasks = task_row.completed_tasks or 0
    in_progress_tasks = task_row.in_progress_tasks or 0
    completion_rate = round((completed_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0.0
    avg_difficulty = round(float(task_row.avg_difficulty or 0), 1)
    avg_completed_difficulty = round(float(task_row.avg_completed_difficulty or 0), 1)

    # Tasks by priority
    priority_result = await db.execute(
        select(
            Task.priority,
            func.count(Task.id).label("count"),
            func.count(case((Task.status == TaskStatus.COMPLETED, 1))).label("completed"),
        )
        .where(and_(*task_filters))
        .group_by(Task.priority)
    )
    priority_breakdown = {}
    for row in priority_result.all():
        p = row.priority.value if hasattr(row.priority, "value") else str(row.priority)
        priority_breakdown[p] = {"total": row.count, "completed": row.completed}

    # On-time completion (completed before due_date)
    on_time_result = await db.execute(
        select(func.count(Task.id)).where(
            and_(
                *task_filters,
                Task.status == TaskStatus.COMPLETED,
                Task.due_date != None,  # noqa: E711
                Task.completed_at != None,  # noqa: E711
                Task.completed_at <= Task.due_date,
            )
        )
    )
    on_time_count = on_time_result.scalar() or 0

    total_with_due = await db.execute(
        select(func.count(Task.id)).where(
            and_(
                *task_filters,
                Task.status == TaskStatus.COMPLETED,
                Task.due_date != None,  # noqa: E711
            )
        )
    )
    total_with_due_count = total_with_due.scalar() or 0
    on_time_rate = round((on_time_count / total_with_due_count * 100), 1) if total_with_due_count > 0 else None

    # ── Daily Report statistics ──────────────────────────────────────
    report_filters = [DailyReport.user_id == user_id]
    if team_id:
        report_filters.append(DailyReport.team_id == team_id)

    report_result = await db.execute(
        select(
            func.count(DailyReport.id).label("total_reports"),
            func.avg(DailyReport.ai_score).label("avg_score"),
            func.max(DailyReport.ai_score).label("max_score"),
            func.min(DailyReport.ai_score).label("min_score"),
        ).where(and_(*report_filters))
    )
    report_row = report_result.one()
    total_reports = report_row.total_reports or 0
    avg_report_score = round(float(report_row.avg_score or 0), 1)
    max_report_score = round(float(report_row.max_score or 0), 1) if report_row.max_score else None
    min_report_score = round(float(report_row.min_score or 0), 1) if report_row.min_score else None

    # ── Reward statistics ────────────────────────────────────────────
    reward_filters = [Reward.user_id == user_id]
    if team_id:
        reward_filters.append(Reward.team_id == team_id)

    reward_result = await db.execute(
        select(
            func.count(Reward.id).label("total_badges"),
            func.sum(Reward.points).label("total_points"),
        ).where(and_(*reward_filters))
    )
    reward_row = reward_result.one()
    total_badges = reward_row.total_badges or 0
    total_points = reward_row.total_points or 0

    # Badge list
    badges_result = await db.execute(
        select(Reward.badge_type, Reward.reason, Reward.created_at)
        .where(and_(*reward_filters))
        .order_by(Reward.created_at.desc())
        .limit(10)
    )
    badges = [
        {
            "type": row.badge_type.value if hasattr(row.badge_type, "value") else str(row.badge_type),
            "reason": row.reason,
            "earned_at": row.created_at.isoformat() if row.created_at else None,
        }
        for row in badges_result.all()
    ]

    return {
        "tasks": {
            "total": total_tasks,
            "completed": completed_tasks,
            "in_progress": in_progress_tasks,
            "completion_rate": completion_rate,
            "avg_difficulty": avg_difficulty,
            "avg_completed_difficulty": avg_completed_difficulty,
            "on_time_rate": on_time_rate,
            "priority_breakdown": priority_breakdown,
        },
        "reports": {
            "total": total_reports,
            "avg_score": avg_report_score,
            "max_score": max_report_score,
            "min_score": min_report_score,
        },
        "rewards": {
            "total_badges": total_badges,
            "total_points": total_points,
            "badges": badges,
        },
    }


def analyze_performance(stats: dict) -> dict:
    """
    AI / rule-based performance analysis.
    Returns strengths, weaknesses, and overall assessment.
    """
    strengths = []
    weaknesses = []
    suggestions = []

    tasks = stats["tasks"]
    reports = stats["reports"]
    rewards = stats["rewards"]

    # ── Task performance ─────────────────────────────────────────────
    if tasks["total"] == 0:
        weaknesses.append("Henüz atanmış görev bulunmuyor")
        suggestions.append("Ekip içinde görev almaya başlayın")
    else:
        cr = tasks["completion_rate"]
        if cr >= 80:
            strengths.append(f"Yüksek görev tamamlama oranı: %{cr}")
        elif cr >= 50:
            suggestions.append(f"Görev tamamlama oranı %{cr} — daha fazla görevi sonuçlandırmaya çalışın")
        else:
            weaknesses.append(f"Düşük görev tamamlama oranı: %{cr}")
            suggestions.append("Öncelikli görevlere odaklanarak tamamlama oranını artırın")

        if tasks["avg_completed_difficulty"] >= 7:
            strengths.append(f"Yüksek zorluktaki görevleri başarıyla tamamlıyor (ort: {tasks['avg_completed_difficulty']}/10)")
        elif tasks["avg_completed_difficulty"] >= 4:
            pass  # normal range
        elif tasks["total"] > 0:
            suggestions.append("Daha zorlayıcı görevler üstlenerek gelişim sağlayabilirsiniz")

        if tasks["on_time_rate"] is not None:
            if tasks["on_time_rate"] >= 80:
                strengths.append(f"Zamanında teslimat oranı yüksek: %{tasks['on_time_rate']}")
            elif tasks["on_time_rate"] < 50:
                weaknesses.append(f"Zamanında teslimat oranı düşük: %{tasks['on_time_rate']}")
                suggestions.append("Görev planlamasını iyileştirerek deadline'lara uyumu artırın")

        # Priority analysis
        pb = tasks["priority_breakdown"]
        urgent_high = 0
        urgent_high_completed = 0
        for p in ["urgent", "high"]:
            if p in pb:
                urgent_high += pb[p]["total"]
                urgent_high_completed += pb[p]["completed"]
        if urgent_high >= 3:
            rate = round(urgent_high_completed / urgent_high * 100, 1) if urgent_high > 0 else 0
            if rate >= 70:
                strengths.append(f"Yüksek öncelikli görevlerde başarılı (%{rate} tamamlama)")
            else:
                weaknesses.append(f"Yüksek öncelikli görevlerde tamamlama oranı düşük (%{rate})")

    # ── Report performance ───────────────────────────────────────────
    if reports["total"] == 0:
        weaknesses.append("Henüz günlük rapor gönderilmemiş")
        suggestions.append("Düzenli günlük rapor göndererek performans takibinizi kolaylaştırın")
    else:
        avg = reports["avg_score"]
        if avg >= 75:
            strengths.append(f"Rapor kalitesi yüksek (ort: {avg}/100)")
        elif avg >= 50:
            suggestions.append(f"Rapor kalitesi ortalama ({avg}/100) — daha detaylı raporlar yazın")
        else:
            weaknesses.append(f"Rapor kalitesi düşük (ort: {avg}/100)")
            suggestions.append("Raporlarınızda daha fazla detay ve görev açıklaması ekleyin")

    # ── Rewards ──────────────────────────────────────────────────────
    if rewards["total_badges"] >= 3:
        strengths.append(f"{rewards['total_badges']} rozet kazanmış — başarılı bir ekip üyesi")
    elif rewards["total_badges"] > 0:
        suggestions.append("Daha fazla rozet kazanmak için tutarlı performans gösterin")

    # ── Overall score ────────────────────────────────────────────────
    score = _calculate_overall_score(tasks, reports, rewards)

    if score >= 80:
        overall = "Üstün performans gösteren bir ekip üyesi"
    elif score >= 60:
        overall = "İyi performans gösteren, gelişime açık bir ekip üyesi"
    elif score >= 40:
        overall = "Ortalama performans — iyileştirme alanları mevcut"
    elif score >= 20:
        overall = "Performans iyileştirme gerekiyor"
    else:
        overall = "Yeterli veri yok veya performans çok düşük"

    return {
        "overall_score": score,
        "overall_assessment": overall,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "suggestions": suggestions,
    }


def _calculate_overall_score(tasks: dict, reports: dict, rewards: dict) -> float:
    """Calculate a composite performance score (0-100)."""
    score = 0.0
    weight_total = 0.0

    # Task completion rate (40% weight)
    if tasks["total"] > 0:
        score += tasks["completion_rate"] * 0.4
        weight_total += 0.4

    # On-time delivery (15% weight)
    if tasks["on_time_rate"] is not None:
        score += tasks["on_time_rate"] * 0.15
        weight_total += 0.15

    # Report quality (25% weight)
    if reports["total"] > 0:
        score += reports["avg_score"] * 0.25
        weight_total += 0.25

    # Difficulty handling (10% weight)
    if tasks["avg_completed_difficulty"] > 0:
        diff_score = min(tasks["avg_completed_difficulty"] / 10 * 100, 100)
        score += diff_score * 0.10
        weight_total += 0.10

    # Badges (10% weight)
    badge_score = min(rewards["total_badges"] / 5 * 100, 100)
    score += badge_score * 0.10
    weight_total += 0.10

    # Normalize
    if weight_total > 0:
        score = score / weight_total

    return round(min(max(score, 0), 100), 1)
