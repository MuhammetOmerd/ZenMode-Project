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


# ═══════════════════════════════════════════════════════════════════
# OPTION C — Rankings, Contribution Grid, Comparison, Leader Dashboard
# ═══════════════════════════════════════════════════════════════════

async def get_team_ranking(db: AsyncSession, team_id: str) -> list:
    """
    Rank all team members by composite performance score.
    Returns a sorted list with rank, user info, and key metrics.
    """
    from app.models.team import TeamMember
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id)
    )
    members = result.scalars().all()

    rankings = []
    for member in members:
        stats = await get_member_stats(db, user_id=member.user_id, team_id=team_id)
        analysis = analyze_performance(stats)
        rankings.append({
            "user_id": member.user_id,
            "full_name": member.user.full_name if member.user else "Bilinmeyen",
            "email": member.user.email if member.user else "",
            "role": member.role.value if hasattr(member.role, "value") else str(member.role),
            "overall_score": analysis["overall_score"],
            "tasks_completed": stats["tasks"]["completed"],
            "completion_rate": stats["tasks"]["completion_rate"],
            "avg_report_score": stats["reports"]["avg_score"],
            "total_badges": stats["rewards"]["total_badges"],
            "total_points": stats["rewards"]["total_points"],
        })

    # Sort by overall_score descending
    rankings.sort(key=lambda x: x["overall_score"], reverse=True)

    # Add rank numbers
    for i, entry in enumerate(rankings):
        entry["rank"] = i + 1

    return rankings


async def get_contribution_grid(db: AsyncSession, user_id: str, team_id: Optional[str] = None, year: Optional[int] = None) -> dict:
    """
    Generate GitHub-style contribution grid from real daily report data.
    Returns a dict with weeks containing daily submission info.
    """
    from datetime import date, timedelta

    if year is None:
        year = datetime.now(timezone.utc).year

    # Start from Jan 1 of the given year
    start_date = date(year, 1, 1)
    end_date = date(year, 12, 31)
    today = date.today()
    if end_date > today:
        end_date = today

    # Get all reports for this user in the given year
    report_filters = [
        DailyReport.user_id == user_id,
        func.date(DailyReport.created_at) >= start_date,
        func.date(DailyReport.created_at) <= end_date,
    ]
    if team_id:
        report_filters.append(DailyReport.team_id == team_id)

    report_result = await db.execute(
        select(
            func.date(DailyReport.created_at).label("report_date"),
            func.count(DailyReport.id).label("count"),
            func.avg(DailyReport.ai_score).label("avg_score"),
        )
        .where(and_(*report_filters))
        .group_by(func.date(DailyReport.created_at))
    )
    report_days = {}
    for row in report_result.all():
        d = row.report_date
        if isinstance(d, str):
            d = date.fromisoformat(d)
        report_days[d.isoformat()] = {
            "count": row.count,
            "avg_score": round(float(row.avg_score or 0), 1),
        }

    # Build weekly grid (ISO weeks)
    weeks = []
    current = start_date
    # Align to Monday
    current = current - timedelta(days=current.weekday())

    while current <= end_date:
        week_data = []
        for day_offset in range(7):
            day = current + timedelta(days=day_offset)
            day_iso = day.isoformat()
            if day_iso in report_days:
                info = report_days[day_iso]
                # Level 1-4 based on score
                score = info["avg_score"]
                if score >= 80:
                    level = 4
                elif score >= 60:
                    level = 3
                elif score >= 40:
                    level = 2
                else:
                    level = 1
                week_data.append({
                    "date": day_iso,
                    "level": level,
                    "count": info["count"],
                    "score": info["avg_score"],
                })
            else:
                week_data.append({
                    "date": day_iso,
                    "level": 0,
                    "count": 0,
                    "score": None,
                })
        weeks.append(week_data)
        current += timedelta(days=7)

    # Calculate total submissions
    total_submissions = sum(d["count"] for w in weeks for d in w)
    active_days = sum(1 for w in weeks for d in w if d["count"] > 0)

    # Calculate current streak
    streak = 0
    check_date = today
    while True:
        d_iso = check_date.isoformat()
        if d_iso in report_days:
            streak += 1
            check_date -= timedelta(days=1)
        else:
            break

    return {
        "year": year,
        "weeks": weeks,
        "summary": {
            "total_submissions": total_submissions,
            "active_days": active_days,
            "current_streak": streak,
            "longest_streak": _calculate_longest_streak(report_days, start_date, end_date),
        },
    }


def _calculate_longest_streak(report_days: dict, start_date, end_date) -> int:
    """Calculate the longest consecutive submission streak."""
    from datetime import timedelta
    longest = 0
    current = 0
    d = start_date
    while d <= end_date:
        if d.isoformat() in report_days:
            current += 1
            longest = max(longest, current)
        else:
            current = 0
        d += timedelta(days=1)
    return longest


async def get_member_vs_team(db: AsyncSession, user_id: str, team_id: str) -> dict:
    """
    Compare a member's stats against the team average.
    Returns member stats, team averages, and a comparison (above/below/equal).
    """
    from app.models.team import TeamMember

    # Get member stats
    member_stats = await get_member_stats(db, user_id=user_id, team_id=team_id)

    # Get all team member IDs
    members_result = await db.execute(
        select(TeamMember.user_id).where(TeamMember.team_id == team_id)
    )
    member_ids = [row[0] for row in members_result.all()]

    if len(member_ids) <= 1:
        return {
            "member": member_stats,
            "team_avg": member_stats,
            "comparison": {},
            "team_size": len(member_ids),
        }

    # Aggregate team stats
    all_stats = []
    for mid in member_ids:
        stats = await get_member_stats(db, user_id=mid, team_id=team_id)
        all_stats.append(stats)

    team_size = len(all_stats)
    team_avg = {
        "tasks": {
            "completion_rate": round(sum(s["tasks"]["completion_rate"] for s in all_stats) / team_size, 1),
            "avg_difficulty": round(sum(s["tasks"]["avg_difficulty"] for s in all_stats) / team_size, 1),
            "total": round(sum(s["tasks"]["total"] for s in all_stats) / team_size, 1),
            "completed": round(sum(s["tasks"]["completed"] for s in all_stats) / team_size, 1),
        },
        "reports": {
            "avg_score": round(sum(s["reports"]["avg_score"] for s in all_stats) / team_size, 1),
            "total": round(sum(s["reports"]["total"] for s in all_stats) / team_size, 1),
        },
        "rewards": {
            "total_badges": round(sum(s["rewards"]["total_badges"] for s in all_stats) / team_size, 1),
            "total_points": round(sum(s["rewards"]["total_points"] for s in all_stats) / team_size, 1),
        },
    }

    def compare(member_val, team_val):
        if member_val > team_val * 1.1:
            return "above"
        elif member_val < team_val * 0.9:
            return "below"
        return "average"

    comparison = {
        "completion_rate": compare(member_stats["tasks"]["completion_rate"], team_avg["tasks"]["completion_rate"]),
        "report_score": compare(member_stats["reports"]["avg_score"], team_avg["reports"]["avg_score"]),
        "badges": compare(member_stats["rewards"]["total_badges"], team_avg["rewards"]["total_badges"]),
        "task_count": compare(member_stats["tasks"]["total"], team_avg["tasks"]["total"]),
    }

    return {
        "member": member_stats,
        "team_avg": team_avg,
        "comparison": comparison,
        "team_size": team_size,
    }


async def get_leader_dashboard(db: AsyncSession, team_id: str) -> dict:
    """
    Leader dashboard: all members' summary performance at a glance.
    Includes team-level aggregates, top/bottom performers, and alerts.
    """
    from app.models.team import TeamMember
    from sqlalchemy.orm import selectinload

    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id)
    )
    members = result.scalars().all()

    member_data = []
    for member in members:
        stats = await get_member_stats(db, user_id=member.user_id, team_id=team_id)
        analysis = analyze_performance(stats)
        member_data.append({
            "user_id": member.user_id,
            "full_name": member.user.full_name if member.user else "Bilinmeyen",
            "role": member.role.value if hasattr(member.role, "value") else str(member.role),
            "overall_score": analysis["overall_score"],
            "completion_rate": stats["tasks"]["completion_rate"],
            "avg_report_score": stats["reports"]["avg_score"],
            "tasks_in_progress": stats["tasks"]["in_progress"],
            "tasks_completed": stats["tasks"]["completed"],
            "tasks_total": stats["tasks"]["total"],
            "total_badges": stats["rewards"]["total_badges"],
            "strengths_count": len(analysis["strengths"]),
            "weaknesses_count": len(analysis["weaknesses"]),
        })

    # Sort by overall score
    member_data.sort(key=lambda x: x["overall_score"], reverse=True)

    # Team aggregates
    team_size = len(member_data)
    if team_size > 0:
        avg_score = round(sum(m["overall_score"] for m in member_data) / team_size, 1)
        avg_completion = round(sum(m["completion_rate"] for m in member_data) / team_size, 1)
        avg_report = round(sum(m["avg_report_score"] for m in member_data) / team_size, 1)
        total_tasks = sum(m["tasks_total"] for m in member_data)
        total_completed = sum(m["tasks_completed"] for m in member_data)
    else:
        avg_score = avg_completion = avg_report = 0.0
        total_tasks = total_completed = 0

    # Alerts
    alerts = []
    for m in member_data:
        if m["tasks_in_progress"] >= 5:
            alerts.append({
                "type": "overloaded",
                "severity": "warning",
                "user_id": m["user_id"],
                "full_name": m["full_name"],
                "message": f"{m['full_name']} aşırı yüklü ({m['tasks_in_progress']} aktif görev)",
            })
        if m["overall_score"] < 30 and m["tasks_total"] > 0:
            alerts.append({
                "type": "low_performance",
                "severity": "caution",
                "user_id": m["user_id"],
                "full_name": m["full_name"],
                "message": f"{m['full_name']} performansı düşük (skor: {m['overall_score']})",
            })
        if m["tasks_total"] == 0:
            alerts.append({
                "type": "no_tasks",
                "severity": "info",
                "user_id": m["user_id"],
                "full_name": m["full_name"],
                "message": f"{m['full_name']} henüz görev almamış",
            })

    return {
        "team_summary": {
            "team_size": team_size,
            "avg_overall_score": avg_score,
            "avg_completion_rate": avg_completion,
            "avg_report_score": avg_report,
            "total_tasks": total_tasks,
            "total_completed": total_completed,
        },
        "members": member_data,
        "top_performers": member_data[:3] if len(member_data) >= 3 else member_data,
        "needs_attention": [m for m in member_data if m["overall_score"] < 40],
        "alerts": alerts,
    }
