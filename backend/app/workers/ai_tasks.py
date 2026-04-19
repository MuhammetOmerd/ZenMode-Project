"""
AI Background Tasks
"""
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.workers.celery_app import celery_app
from app.config import settings

logger = logging.getLogger(__name__)

# Module-level shared engine — created once per worker process, reused across
# all task calls. Avoids the overhead and leak risk of per-task engine creation.
_sync_url = settings.DATABASE_URL.replace("+asyncpg", "+psycopg2")
_engine = create_engine(_sync_url, pool_pre_ping=True)


@celery_app.task
def analyze_daily_report(report_id: str):
    """Background task to analyze a daily report with AI."""
    from app.models.daily_report import DailyReport
    from app.services.ai_service import _analyze_rule_based

    try:
        with Session(_engine) as session:
            report = session.query(DailyReport).filter(DailyReport.id == report_id).first()
            if not report:
                logger.error(f"Report {report_id} not found")
                return

            analysis = _analyze_rule_based(
                summary=report.summary,
                tasks_completed=report.tasks_completed,
            )

            report.ai_score = analysis.get("score")
            report.ai_feedback = analysis.get("feedback")
            report.missing_details = analysis.get("missing_details")
            session.commit()
            logger.info(f"Report {report_id} analyzed successfully, score: {report.ai_score}")
    except Exception as e:
        logger.error(f"Failed to analyze report {report_id}: {e}")


@celery_app.task
def calculate_skill_match(task_id: str, team_id: str):
    """Background task to calculate skill match scores for a task."""
    from app.models.task import Task

    try:
        with Session(_engine) as session:
            task = session.query(Task).filter(Task.id == task_id).first()
            if not task:
                return

            difficulty = task.difficulty_level
            base_score = 10.0 - (difficulty * 0.5)
            task.skill_match_score = max(min(base_score, 10.0), 0.0)
            task.ai_recommendations = {
                "suggestion": "Assign to a senior developer" if difficulty > 7 else "Good for any team member",
                "estimated_effort_hours": difficulty * 1.5,
            }
            session.commit()
            logger.info(f"Skill match calculated for task {task_id}")
    except Exception as e:
        logger.error(f"Failed to calculate skill match for {task_id}: {e}")


@celery_app.task
def run_risk_analysis(team_id: str):
    """Background task to run risk analysis for a team."""
    from sqlalchemy import func
    from app.models.task import Task, TaskStatus

    try:
        with Session(_engine) as session:
            overdue_count = session.query(Task).filter(
                Task.team_id == team_id,
                Task.status.notin_([TaskStatus.COMPLETED, TaskStatus.CANCELLED]),
                Task.due_date < func.now()
            ).count()

            if overdue_count > 0:
                logger.warning(f"Risk Alert: Team {team_id} has {overdue_count} overdue tasks")
    except Exception as e:
        logger.error(f"Failed to run risk analysis for team {team_id}: {e}")


@celery_app.task
def award_badges(user_id: str, team_id: str):
    """Background task to check and award badges."""
    from app.models.task import Task, TaskStatus
    from app.models.reward import Reward, BadgeType

    try:
        with Session(_engine) as session:
            completed_tasks = session.query(Task).filter(
                Task.assignee_id == user_id,
                Task.team_id == team_id,
                Task.status == TaskStatus.COMPLETED
            ).count()

            if completed_tasks >= 10:
                has_badge = session.query(Reward).filter(
                    Reward.user_id == user_id,
                    Reward.badge_type == BadgeType.FAST_SOLVER
                ).first()
                if not has_badge:
                    reward = Reward(
                        user_id=user_id,
                        team_id=team_id,
                        badge_type=BadgeType.FAST_SOLVER,
                        points=100,
                        reason="Completed 10 tasks successfully",
                    )
                    session.add(reward)
                    session.commit()
                    logger.info(f"Awarded FAST_SOLVER badge to user {user_id}")
    except Exception as e:
        logger.error(f"Failed to award badges to {user_id}: {e}")
