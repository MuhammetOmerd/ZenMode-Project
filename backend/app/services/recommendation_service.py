"""
Recommendation Service (Option D)
Task assignment recommendations, workload balancing, and completion time prediction.
"""
from typing import Optional, List
from datetime import datetime, timezone, timedelta

from sqlalchemy import select, func, and_, case
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.task import Task, TaskStatus, TaskPriority
from app.models.team import TeamMember
from app.models.daily_report import DailyReport
from app.models.reward import Reward
from app.services.profile_service import get_member_stats, analyze_performance, _calculate_overall_score


async def recommend_assignee(db: AsyncSession, team_id: str, task_data: dict) -> dict:
    """
    Recommend the best team member to assign a task to.
    
    Considers:
    - Member's current workload (fewer active tasks = better)
    - Difficulty match (member's avg completed difficulty vs task difficulty)
    - Completion rate (higher = better)
    - Task priority handling (for urgent/high tasks, prefer members proven with them)
    
    Returns ranked list of members with scores and reasoning.
    """
    # Get all team members
    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id)
    )
    members = result.scalars().all()

    task_difficulty = task_data.get("difficulty_level", 5)
    task_priority = task_data.get("priority", "medium")

    candidates = []
    for member in members:
        stats = await get_member_stats(db, user_id=member.user_id, team_id=team_id)
        
        # Current workload
        active_tasks = stats["tasks"]["in_progress"]
        
        # ── Score calculation ────────────────────────────────────────
        score = 0.0
        reasons = []

        # 1. Workload factor (30%) — fewer active tasks = higher score
        if active_tasks == 0:
            workload_score = 100
            reasons.append("Şu anda aktif görevi yok — uygun kapasite")
        elif active_tasks <= 2:
            workload_score = 80
            reasons.append(f"Düşük iş yükü ({active_tasks} aktif görev)")
        elif active_tasks <= 4:
            workload_score = 50
            reasons.append(f"Orta iş yükü ({active_tasks} aktif görev)")
        else:
            workload_score = max(10, 100 - active_tasks * 15)
            reasons.append(f"Yüksek iş yükü ({active_tasks} aktif görev) — dikkatli olun")
        score += workload_score * 0.30

        # 2. Difficulty match (25%) — closer to task difficulty = better
        avg_diff = stats["tasks"]["avg_completed_difficulty"]
        if avg_diff > 0:
            diff_gap = abs(avg_diff - task_difficulty)
            if diff_gap <= 1:
                diff_score = 100
                reasons.append(f"Zorluk seviyesi uyumlu (ort: {avg_diff}/10, görev: {task_difficulty}/10)")
            elif diff_gap <= 3:
                diff_score = 70
            else:
                diff_score = 40
                if avg_diff < task_difficulty:
                    reasons.append(f"Zorluk seviyesi üyenin ortalamasından yüksek ({avg_diff} vs {task_difficulty})")
        else:
            diff_score = 50  # No data
            reasons.append("Zorluk karşılaştırması için yeterli veri yok")
        score += diff_score * 0.25

        # 3. Completion rate (25%)
        cr = stats["tasks"]["completion_rate"]
        score += cr * 0.25
        if cr >= 80:
            reasons.append(f"Yüksek tamamlama oranı (%{cr})")
        elif cr < 50 and stats["tasks"]["total"] > 0:
            reasons.append(f"Düşük tamamlama oranı (%{cr})")

        # 4. Priority handling (20%) — for urgent/high tasks
        if task_priority in ["urgent", "high"]:
            pb = stats["tasks"]["priority_breakdown"]
            urgent_high_completed = 0
            urgent_high_total = 0
            for p in ["urgent", "high"]:
                if p in pb:
                    urgent_high_total += pb[p]["total"]
                    urgent_high_completed += pb[p]["completed"]
            if urgent_high_total > 0:
                priority_rate = (urgent_high_completed / urgent_high_total) * 100
                score += priority_rate * 0.20
                if priority_rate >= 70:
                    reasons.append(f"Yüksek öncelikli görevlerde başarılı (%{round(priority_rate, 0)})")
            else:
                score += 50 * 0.20  # Neutral
        else:
            score += 70 * 0.20  # Default for normal priority tasks

        candidates.append({
            "user_id": member.user_id,
            "full_name": member.user.full_name if member.user else "Bilinmeyen",
            "email": member.user.email if member.user else "",
            "role": member.role.value if hasattr(member.role, "value") else str(member.role),
            "recommendation_score": round(score, 1),
            "active_tasks": active_tasks,
            "completion_rate": cr,
            "avg_difficulty": avg_diff,
            "reasons": reasons,
        })

    # Sort by recommendation score descending
    candidates.sort(key=lambda x: x["recommendation_score"], reverse=True)

    # Add rank and recommendation labels
    for i, c in enumerate(candidates):
        c["rank"] = i + 1
        if i == 0:
            c["recommendation"] = "En uygun aday"
        elif i == 1:
            c["recommendation"] = "İkinci en uygun"
        elif i == 2:
            c["recommendation"] = "Üçüncü seçenek"
        else:
            c["recommendation"] = "Alternatif"

    return {
        "task_info": {
            "difficulty_level": task_difficulty,
            "priority": task_priority,
            "title": task_data.get("title", ""),
        },
        "recommendations": candidates,
        "best_candidate": candidates[0] if candidates else None,
    }


async def get_workload_balance(db: AsyncSession, team_id: str) -> dict:
    """
    Analyze workload distribution across the team.
    Identifies overloaded and underutilized members.
    """
    result = await db.execute(
        select(TeamMember)
        .options(selectinload(TeamMember.user))
        .where(TeamMember.team_id == team_id)
    )
    members = result.scalars().all()

    workload_data = []
    total_active = 0
    
    for member in members:
        # Count active tasks (in_progress + todo)
        active_result = await db.execute(
            select(func.count(Task.id)).where(
                and_(
                    Task.assignee_id == member.user_id,
                    Task.team_id == team_id,
                    Task.status.in_([TaskStatus.IN_PROGRESS, TaskStatus.TODO]),
                )
            )
        )
        active_count = active_result.scalar() or 0
        total_active += active_count

        # Count completed this week
        week_ago = datetime.now(timezone.utc) - timedelta(days=7)
        completed_result = await db.execute(
            select(func.count(Task.id)).where(
                and_(
                    Task.assignee_id == member.user_id,
                    Task.team_id == team_id,
                    Task.status == TaskStatus.COMPLETED,
                    Task.completed_at >= week_ago,
                )
            )
        )
        completed_this_week = completed_result.scalar() or 0

        # Overdue tasks
        now = datetime.now(timezone.utc)
        overdue_result = await db.execute(
            select(func.count(Task.id)).where(
                and_(
                    Task.assignee_id == member.user_id,
                    Task.team_id == team_id,
                    Task.status.in_([TaskStatus.IN_PROGRESS, TaskStatus.TODO]),
                    Task.due_date != None,  # noqa: E711
                    Task.due_date < now,
                )
            )
        )
        overdue_count = overdue_result.scalar() or 0

        # Determine status
        if active_count >= 6:
            workload_status = "overloaded"
        elif active_count >= 4:
            workload_status = "heavy"
        elif active_count >= 2:
            workload_status = "balanced"
        elif active_count >= 1:
            workload_status = "light"
        else:
            workload_status = "idle"

        workload_data.append({
            "user_id": member.user_id,
            "full_name": member.user.full_name if member.user else "Bilinmeyen",
            "role": member.role.value if hasattr(member.role, "value") else str(member.role),
            "active_tasks": active_count,
            "completed_this_week": completed_this_week,
            "overdue_tasks": overdue_count,
            "workload_status": workload_status,
        })

    team_size = len(workload_data)
    avg_workload = round(total_active / team_size, 1) if team_size > 0 else 0

    # Generate alerts
    alerts = []
    overloaded = [m for m in workload_data if m["workload_status"] == "overloaded"]
    idle = [m for m in workload_data if m["workload_status"] == "idle"]
    with_overdue = [m for m in workload_data if m["overdue_tasks"] > 0]

    for m in overloaded:
        alerts.append({
            "type": "overloaded",
            "severity": "warning",
            "message": f"⚠️ {m['full_name']} aşırı yüklü ({m['active_tasks']} aktif görev). Bazı görevleri yeniden dağıtmayı düşünün.",
            "user_id": m["user_id"],
        })

    for m in idle:
        alerts.append({
            "type": "idle",
            "severity": "info",
            "message": f"ℹ️ {m['full_name']} şu anda boşta. Yeni görevler atanabilir.",
            "user_id": m["user_id"],
        })

    for m in with_overdue:
        alerts.append({
            "type": "overdue",
            "severity": "caution",
            "message": f"🔴 {m['full_name']} — {m['overdue_tasks']} gecikmiş görev var!",
            "user_id": m["user_id"],
        })

    # Balance score (0-100, higher = more balanced)
    if team_size > 1:
        workloads = [m["active_tasks"] for m in workload_data]
        mean = sum(workloads) / len(workloads)
        variance = sum((w - mean) ** 2 for w in workloads) / len(workloads)
        std_dev = variance ** 0.5
        # Lower std_dev = more balanced
        balance_score = round(max(0, 100 - std_dev * 20), 1)
    else:
        balance_score = 100.0

    return {
        "team_summary": {
            "team_size": team_size,
            "total_active_tasks": total_active,
            "avg_workload": avg_workload,
            "balance_score": balance_score,
        },
        "members": workload_data,
        "alerts": alerts,
        "recommendations": _generate_balance_recommendations(workload_data, avg_workload),
    }


def _generate_balance_recommendations(workload_data: list, avg_workload: float) -> list:
    """Generate actionable recommendations for improving workload balance."""
    recommendations = []
    
    overloaded = [m for m in workload_data if m["active_tasks"] > avg_workload + 2]
    underloaded = [m for m in workload_data if m["active_tasks"] < max(avg_workload - 2, 0)]

    if overloaded and underloaded:
        for over in overloaded:
            for under in underloaded:
                transfer_count = min(
                    over["active_tasks"] - int(avg_workload),
                    int(avg_workload) - under["active_tasks"] + 1,
                )
                if transfer_count > 0:
                    recommendations.append({
                        "action": "transfer",
                        "from_user": over["full_name"],
                        "from_user_id": over["user_id"],
                        "to_user": under["full_name"],
                        "to_user_id": under["user_id"],
                        "suggested_count": transfer_count,
                        "message": f"{over['full_name']}'dan {under['full_name']}'a {transfer_count} görev aktarılabilir",
                    })
    
    if not recommendations and len(workload_data) > 0:
        recommendations.append({
            "action": "none",
            "message": "İş yükü dengeli görünüyor, şu an öneri bulunmuyor.",
        })

    return recommendations


async def predict_completion_time(db: AsyncSession, user_id: str, team_id: str, task_data: dict) -> dict:
    """
    Predict how long a member will take to complete a task,
    based on their historical performance with similar difficulty tasks.
    """
    task_difficulty = task_data.get("difficulty_level", 5)
    
    # Get completed tasks with timestamps for this user
    completed_result = await db.execute(
        select(
            Task.difficulty_level,
            Task.created_at,
            Task.completed_at,
        ).where(
            and_(
                Task.assignee_id == user_id,
                Task.team_id == team_id,
                Task.status == TaskStatus.COMPLETED,
                Task.completed_at != None,  # noqa: E711
                Task.created_at != None,  # noqa: E711
            )
        )
    )
    completed_tasks = completed_result.all()

    if not completed_tasks:
        return {
            "user_id": user_id,
            "prediction": None,
            "confidence": "low",
            "message": "Yeterli geçmiş veri yok — tahmin yapılamıyor",
            "data_points": 0,
        }

    # Calculate average completion time by difficulty bucket
    similar_tasks = []
    all_tasks_times = []

    for task in completed_tasks:
        if task.completed_at and task.created_at:
            duration = (task.completed_at - task.created_at).total_seconds()
            duration_days = duration / 86400  # Convert to days
            if duration_days >= 0:
                all_tasks_times.append(duration_days)
                # Similar difficulty (within ±2 range)
                if task.difficulty_level and abs(task.difficulty_level - task_difficulty) <= 2:
                    similar_tasks.append(duration_days)

    if similar_tasks:
        avg_days = sum(similar_tasks) / len(similar_tasks)
        data_points = len(similar_tasks)
        confidence = "high" if data_points >= 5 else "medium" if data_points >= 2 else "low"
        
        # Adjust for difficulty difference
        avg_past_difficulty = sum(
            t.difficulty_level for t in completed_tasks 
            if t.difficulty_level and abs(t.difficulty_level - task_difficulty) <= 2
        ) / data_points if data_points > 0 else task_difficulty
        
        difficulty_factor = 1.0
        if avg_past_difficulty > 0:
            difficulty_factor = task_difficulty / avg_past_difficulty

        predicted_days = round(avg_days * difficulty_factor, 1)
    elif all_tasks_times:
        avg_days = sum(all_tasks_times) / len(all_tasks_times)
        data_points = len(all_tasks_times)
        confidence = "low"
        
        # Use general average with difficulty scaling
        base_avg_difficulty = sum(
            t.difficulty_level for t in completed_tasks if t.difficulty_level
        ) / len([t for t in completed_tasks if t.difficulty_level]) if any(t.difficulty_level for t in completed_tasks) else 5
        
        difficulty_factor = task_difficulty / base_avg_difficulty if base_avg_difficulty > 0 else 1.0
        predicted_days = round(avg_days * difficulty_factor, 1)
    else:
        return {
            "user_id": user_id,
            "prediction": None,
            "confidence": "low",
            "message": "Geçmiş görev süreleri hesaplanamıyor",
            "data_points": 0,
        }

    # Format prediction
    if predicted_days < 1:
        time_str = f"{round(predicted_days * 24, 1)} saat"
    elif predicted_days < 7:
        time_str = f"{predicted_days} gün"
    else:
        time_str = f"{round(predicted_days / 7, 1)} hafta"

    return {
        "user_id": user_id,
        "prediction": {
            "estimated_days": predicted_days,
            "estimated_display": time_str,
            "difficulty_factor": round(difficulty_factor, 2),
        },
        "confidence": confidence,
        "message": f"Bu üyenin benzer zorluk seviyesindeki görevleri ortalama {time_str}da tamamladığı tahmin ediliyor",
        "data_points": data_points,
        "historical_avg_days": round(avg_days, 1),
    }
