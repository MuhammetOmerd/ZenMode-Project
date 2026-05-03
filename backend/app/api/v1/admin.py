"""
Admin-only endpoints â€” protected by require_superuser dependency.
"""
from typing import Annotated, Optional, Union
from datetime import datetime, timedelta
from time import perf_counter

from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy import select, func, cast, String, text, case
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis_utils import invalidate_admin_stats_cache
from app.api.dependencies import require_superuser
from app.models.user import User
from app.models.team import Team, TeamMember
from app.models.task import Task
from app.models.column import Column
from app.models.activity_log import ActivityLog
from app.models.admin_audit_log import AdminAuditLog, AdminActionEnum
from app.models.security_event import SecurityEvent
from app.models.system_settings import SystemSettings
from app.models.announcement_schedule import AnnouncementSchedule
from app.models.reward import Reward
from app.models.workflow_node import WorkflowNode
from app.models.risk_scenario import RiskScenario
from app.models.sprint import Sprint
from app.models.ai_suggestion import AiSuggestion
from app.models.time_entry import TimeEntry
from app.schemas.admin import (
    AdminTeamListResponse,
    AdminTeamDetailResponse,
    AdminTeamListItem,
    AdminTeamOwner,
    AdminTeamMemberInfo,
    AdminTeamColumnStat,
    AdminTeamFreezeUpdate,
    AdminLogListResponse,
    AdminUserListResponse,
    AdminUserUpdate,
    BulkActionRequest,
    AdminUserDetailResponse,
    AdminAuditLogListResponse,
    AdminAuditLogItem,
    AdminSettingsResponse,
    AdminSettingsUpdate,
    AdminUserBadge,
    AdminHealthCacheStatus,
    AdminHealthDependency,
    AdminHealthResponse,
    AdminSecurityEventItem,
    AdminSecurityEventListResponse,
    AdminSecurityOverviewResponse,
    AdminSettingsRollbackRequest,
    AdminIpRiskItem,
    AdminIpRiskResponse,
    AdminSessionRevokeRequest,
    AdminTeamLicenseItem,
    AdminTeamLicenseResponse,
    AdminAnnouncementCreate,
    AdminAnnouncementItem,
    AdminAnnouncementListResponse,
    CrisisModeRequest,
    CrisisModeResponse,
    LicenseCapacityForecastItem,
    LicenseCapacityForecastResponse,
    AnnouncementSimulationRequest,
    AnnouncementSimulationResponse,
    AdminScorecardResponse,
    AdminPreferencesResponse,
    AdminPreferencesUpdate,
    AdminRiskHeatmapResponse,
    AdminRiskHeatmapDayRow,
    AdminRiskTimelinePoint,
)
from pydantic import BaseModel
from app.workers.email_tasks import send_account_status_email
from app.workers.admin_tasks import dispatch_scheduled_announcement

def _normalize_admin_action(action: Union[str, AdminActionEnum]) -> Optional[AdminActionEnum]:
    if isinstance(action, AdminActionEnum):
        return action
    if not isinstance(action, str):
        return None
    # Support both enum names (e.g. "UPDATE_SETTINGS") and enum values
    # (e.g. "admin_settings_updated") used across older call sites.
    try:
        return AdminActionEnum[action]
    except KeyError:
        pass
    try:
        return AdminActionEnum(action)
    except ValueError:
        return None


def log_admin_action(db: AsyncSession, admin_id: str, action: Union[str, AdminActionEnum], target_type: str, target_id: str, detail: Optional[dict] = None):
    normalized_action = _normalize_admin_action(action)
    if normalized_action is None:
        return
    log = AdminAuditLog(
        admin_user_id=str(admin_id),
        action=normalized_action,
        target_type=target_type,
        target_id=str(target_id),
        detail=detail or {}
    )
    db.add(log)


SYSTEM_SETTINGS_DEFAULTS = {
    "registration_enabled": True,
    "max_teams_per_user": 5,
    "ai_features_enabled": True,
    "announcement_message": None,
    "site_name": "ZenMode",
    "maintenance_mode": False,
    "require_email_verification": False,
    "session_timeout_minutes": 1440,
    "max_login_attempts": 5,
    "default_ai_model": "gemini-1.5-pro",
    "system_email_sender": "noreply@zenmode.app",
    "default_theme": "dark",
    "team_member_limit": 25,
}


async def _load_system_settings(db: AsyncSession) -> tuple[SystemSettings | None, dict]:
    result = await db.execute(select(SystemSettings).where(SystemSettings.key == "global_settings"))
    settings_obj = result.scalar_one_or_none()
    current_values = dict(SYSTEM_SETTINGS_DEFAULTS)
    if settings_obj and settings_obj.value:
        current_values.update(settings_obj.value)
    return settings_obj, current_values


def _build_settings_diff(previous_values: dict, new_values: dict) -> dict:
    diff: dict = {}
    for key, before_value in previous_values.items():
        after_value = new_values.get(key)
        if before_value != after_value:
            diff[key] = {"before": before_value, "after": after_value}
    return diff


def _user_pref_dict(user: User) -> dict:
    if isinstance(user.preferences, dict):
        return dict(user.preferences)
    return {}


def _safe_team_id_for_activity(user: User) -> str:
    # ActivityLog requires team_id; for global admin actions we use a stable pseudo id.
    return str(user.id)


def _default_admin_dashboard_table_preferences() -> dict:
    return {
        "hidden_columns": [],
        "sticky_first_column": True,
        "saved_views": [],
        "active_view_id": None,
    }

router = APIRouter()


import json
from app.core.redis import get_redis
import redis.asyncio as redis

ADMIN_API_START_TIME = datetime.utcnow()

@router.get("/stats")
async def admin_stats(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Return high-level platform statistics for the admin dashboard (cached)."""
    
    # Try getting from cache
    cache_key = "admin:stats:summary:v2"
    try:
        cached_data = await redis_client.get(cache_key)
        if cached_data:
            return json.loads(cached_data)
    except Exception as e:
        print(f"Redis cache error: {e}")
        # Proceed if redis fails

    # Users
    total_users = (await db.execute(select(func.count(User.id)))).scalar() or 0
    active_users = (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar() or 0
    passive_users = (await db.execute(select(func.count(User.id)).where(User.is_active == False))).scalar() or 0
    
    seven_days_ago = datetime.utcnow() - timedelta(days=7)
    new_users_last_7_days = (await db.execute(select(func.count(User.id)).where(User.created_at >= seven_days_ago))).scalar() or 0
    
    superuser_count = (await db.execute(select(func.count(User.id)).where(User.is_superuser == True))).scalar() or 0

    # Teams
    total_teams = (await db.execute(select(func.count(Team.id)))).scalar() or 0

    # Tasks
    total_tasks = (await db.execute(select(func.count(Task.id)))).scalar() or 0
    
    tasks_by_status_result = await db.execute(select(Task.status, func.count(Task.id)).group_by(Task.status))
    tasks_by_status = {str(row[0].value if hasattr(row[0], 'value') else row[0]): row[1] for row in tasks_by_status_result.all()}

    # WebSocket connections from Redis
    active_ws_connections = 0
    try:
        ws_count_str = await redis_client.get("zenmode:ws:active_connections")
        if ws_count_str:
            active_ws_connections = int(ws_count_str)
            if active_ws_connections < 0:
                active_ws_connections = 0
    except Exception as e:
        print(f"Redis ws count error: {e}")

    stats = {
        "total_users": total_users,
        "active_users": active_users,
        "passive_users": passive_users,
        "total_teams": total_teams,
        "total_tasks": total_tasks,
        "tasks_by_status": tasks_by_status,
        "new_users_last_7_days": new_users_last_7_days,
        "active_ws_connections": active_ws_connections,
        "superuser_count": superuser_count,
    }
    
    # Save to cache contextually (cache for 60 seconds)
    try:
        await redis_client.setex(cache_key, 60, json.dumps(stats))
    except Exception as e:
        print(f"Redis cache save error: {e}")

    return stats


@router.get("/health", response_model=AdminHealthResponse)
async def admin_health(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis),
):
    """Live dependency health checks for admin panel."""
    generated_at = datetime.utcnow()

    db_latency_ms: Optional[float] = None
    db_status = "healthy"
    db_detail: Optional[str] = None
    db_started = perf_counter()
    try:
        await db.execute(text("SELECT 1"))
        db_latency_ms = round((perf_counter() - db_started) * 1000, 2)
    except Exception as exc:
        db_status = "unhealthy"
        db_detail = str(exc)

    redis_latency_ms: Optional[float] = None
    redis_status = "healthy"
    redis_detail: Optional[str] = None
    admin_stats_cached = False
    system_settings_cached = False
    active_ws_connections = 0
    redis_started = perf_counter()
    try:
        await redis_client.ping()
        redis_latency_ms = round((perf_counter() - redis_started) * 1000, 2)
        admin_stats_cached = bool(await redis_client.exists("admin:stats:summary:v2"))
        system_settings_cached = bool(await redis_client.exists("system:settings"))
        ws_count = await redis_client.get("zenmode:ws:active_connections")
        active_ws_connections = int(ws_count) if ws_count and ws_count.isdigit() else 0
    except Exception as exc:
        redis_status = "unhealthy"
        redis_detail = str(exc)

    uptime_seconds = int((generated_at - ADMIN_API_START_TIME).total_seconds())
    return AdminHealthResponse(
        generated_at=generated_at,
        api_uptime_seconds=max(uptime_seconds, 0),
        database=AdminHealthDependency(status=db_status, latency_ms=db_latency_ms, detail=db_detail),
        redis=AdminHealthDependency(status=redis_status, latency_ms=redis_latency_ms, detail=redis_detail),
        cache=AdminHealthCacheStatus(
            admin_stats_cached=admin_stats_cached,
            system_settings_cached=system_settings_cached,
        ),
        active_ws_connections=active_ws_connections,
    )


@router.get("/security/overview", response_model=AdminSecurityOverviewResponse)
async def admin_security_overview(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Aggregated security KPIs for last 24 hours."""
    generated_at = datetime.utcnow()
    since = generated_at - timedelta(hours=24)

    failed_logins_24h = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.event_type == "LOGIN_FAILED_INVALID_CREDENTIALS",
                SecurityEvent.occurred_at >= since,
            )
        )
    ).scalar() or 0
    blocked_logins_24h = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.event_type == "LOGIN_BLOCKED_SUSPENDED",
                SecurityEvent.occurred_at >= since,
            )
        )
    ).scalar() or 0
    successful_logins_24h = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.event_type == "LOGIN_SUCCESS",
                SecurityEvent.occurred_at >= since,
            )
        )
    ).scalar() or 0
    unresolved_events = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(SecurityEvent.status == "open")
        )
    ).scalar() or 0
    high_severity_open_events = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.status == "open",
                SecurityEvent.severity.in_(["high", "critical"]),
            )
        )
    ).scalar() or 0
    suspended_users = (
        await db.execute(select(func.count(User.id)).where(User.is_active == False))
    ).scalar() or 0
    frozen_teams = (
        await db.execute(select(func.count(Team.id)).where(Team.status == "frozen"))
    ).scalar() or 0

    return AdminSecurityOverviewResponse(
        generated_at=generated_at,
        failed_logins_24h=failed_logins_24h,
        blocked_logins_24h=blocked_logins_24h,
        successful_logins_24h=successful_logins_24h,
        unresolved_events=unresolved_events,
        high_severity_open_events=high_severity_open_events,
        suspended_users=suspended_users,
        frozen_teams=frozen_teams,
    )


@router.get("/security/events", response_model=AdminSecurityEventListResponse)
async def admin_security_events(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    page: int = 1,
    size: int = 25,
    severity: Optional[str] = None,
    status_filter: Optional[str] = None,
    event_type: Optional[str] = None,
):
    """List security events with filtering."""
    safe_page = max(page, 1)
    safe_size = min(max(size, 1), 100)
    offset = (safe_page - 1) * safe_size

    query = select(SecurityEvent)
    if severity:
        query = query.where(SecurityEvent.severity == severity)
    if status_filter:
        query = query.where(SecurityEvent.status == status_filter)
    if event_type:
        query = query.where(SecurityEvent.event_type == event_type)

    total_count = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar() or 0
    result = await db.execute(
        query.order_by(SecurityEvent.occurred_at.desc()).offset(offset).limit(safe_size)
    )
    events = result.scalars().all()

    items = [
        AdminSecurityEventItem(
            id=str(event.id),
            event_type=event.event_type,
            severity=event.severity,
            status=event.status,
            email=event.email,
            user_id=str(event.user_id) if event.user_id else None,
            ip_address=event.ip_address,
            user_agent=event.user_agent,
            reason=event.reason,
            metadata_=event.metadata_,
            resolved_at=event.resolved_at,
            resolved_by_admin_id=str(event.resolved_by_admin_id) if event.resolved_by_admin_id else None,
            occurred_at=event.occurred_at,
            created_at=event.created_at,
            updated_at=event.updated_at,
        )
        for event in events
    ]

    return AdminSecurityEventListResponse(
        items=items,
        total=total_count,
        page=safe_page,
        size=safe_size,
    )


@router.patch("/security/events/{event_id}/resolve")
async def admin_resolve_security_event(
    event_id: str,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Mark a security event as resolved."""
    result = await db.execute(select(SecurityEvent).where(SecurityEvent.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Security event bulunamadÄ±")

    if event.status != "resolved":
        event.status = "resolved"
        event.resolved_at = datetime.utcnow()
        event.resolved_by_admin_id = str(admin.id)
        db.add(event)
        await db.commit()

    return {"message": "Security event Ã§Ã¶zÃ¼ldÃ¼", "id": str(event.id)}



@router.get("/security/ip-risk", response_model=AdminIpRiskResponse)
async def admin_security_ip_risk(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Compute per-IP risk score using last 24h security events."""
    since = datetime.utcnow() - timedelta(hours=24)
    rows = (
        await db.execute(
            select(
                SecurityEvent.ip_address,
                func.sum(case((SecurityEvent.event_type == "LOGIN_FAILED_INVALID_CREDENTIALS", 1), else_=0)).label("failed_count"),
                func.sum(case((SecurityEvent.event_type == "LOGIN_BLOCKED_SUSPENDED", 1), else_=0)).label("blocked_count"),
                func.sum(case((SecurityEvent.event_type == "LOGIN_SUCCESS", 1), else_=0)).label("success_count"),
                func.count(func.distinct(SecurityEvent.email)).label("unique_emails"),
            )
            .where(SecurityEvent.occurred_at >= since, SecurityEvent.ip_address.isnot(None))
            .group_by(SecurityEvent.ip_address)
            .order_by(func.sum(case((SecurityEvent.event_type == "LOGIN_FAILED_INVALID_CREDENTIALS", 1), else_=0)).desc())
            .limit(20)
        )
    ).all()

    items: list[AdminIpRiskItem] = []
    for ip, failed_count, blocked_count, success_count, unique_emails in rows:
        failed = int(failed_count or 0)
        blocked = int(blocked_count or 0)
        success = int(success_count or 0)
        unique = int(unique_emails or 0)
        score = min(100, failed * 8 + blocked * 12 + max(unique - 1, 0) * 6 - min(success, 3) * 3)
        items.append(
            AdminIpRiskItem(
                ip_address=str(ip),
                failed_attempts_24h=failed,
                blocked_attempts_24h=blocked,
                successful_logins_24h=success,
                unique_emails_24h=unique,
                risk_score=max(score, 0),
            )
        )

    return AdminIpRiskResponse(generated_at=datetime.utcnow(), items=items)


@router.post("/security/revoke-sessions")
async def admin_revoke_sessions(
    body: AdminSessionRevokeRequest,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """One-click revoke sessions: all users or a specific user."""
    updated = 0
    if body.user_id:
        result = await db.execute(select(User).where(User.id == body.user_id))
        target = result.scalar_one_or_none()
        if not target:
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
        target.session_version = int(getattr(target, "session_version", 1)) + 1
        db.add(target)
        updated = 1
        log_admin_action(db, str(admin.id), "admin_sessions_revoked", "user", str(target.id), {"scope": "user"})
    else:
        result = await db.execute(select(User))
        users = result.scalars().all()
        for usr in users:
            usr.session_version = int(getattr(usr, "session_version", 1)) + 1
            db.add(usr)
            updated += 1
        log_admin_action(db, str(admin.id), "admin_sessions_revoked", "system", "all_users", {"scope": "all"})
    await db.commit()
    return {"message": "Oturumlar geçersiz kılındı", "updated": updated}
@router.get("/users", response_model=AdminUserListResponse)
async def admin_list_users(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    page: int = 1,
    size: int = 20,
    search: Optional[str] = None,
    status_filter: Optional[str] = None, # 'active', 'passive', or None
    role_filter: Optional[str] = None, # 'admin', 'user', or None
):
    """List all users with their superuser status (paginated)."""
    offset = (page - 1) * size

    query = (
        select(User, func.count(TeamMember.team_id).label("team_count"))
        .outerjoin(TeamMember, User.id == TeamMember.user_id)
        .group_by(User.id)
    )
    
    if search:
        query = query.where(
            func.lower(User.email).contains(search.lower()) | 
            func.lower(User.full_name).contains(search.lower())
        )
        
    if status_filter == 'active':
        query = query.where(User.is_active == True)
    elif status_filter == 'passive':
        query = query.where(User.is_active == False)
        
    if role_filter == 'admin':
        query = query.where(User.is_superuser == True)
    elif role_filter == 'user':
        query = query.where(User.is_superuser == False)

    # Total count
    count_query = select(func.count()).select_from(query.subquery())
    total_count = (await db.execute(count_query)).scalar() or 0

    result = await db.execute(
        query.order_by(User.created_at.desc()).offset(offset).limit(size)
    )
    users_with_counts = result.all()

    items = [
        {
            "id": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "is_active": u.is_active,
            "is_superuser": u.is_superuser,
            "force_password_reset": bool(getattr(u, "force_password_reset", False)),
            "two_factor_required": bool(getattr(u, "two_factor_required", False)),
            "created_at": u.created_at,
            "team_count": team_count,
        }
        for u, team_count in users_with_counts
    ]

    return AdminUserListResponse(
        items=items,
        total=total_count,
        page=page,
        size=size
    )

@router.get("/users/{user_id}", response_model=AdminUserDetailResponse)
async def admin_get_user_detail(
    user_id: str,
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Get detailed information about a user."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="KullanÄ±cÄ± bulunamadÄ±")

    # Get user's teams
    teams_result = await db.execute(
        select(Team, TeamMember.role).join(TeamMember).where(TeamMember.user_id == user_id).options(selectinload(Team.owner))
    )
    db_teams_roles = teams_result.all()
    teams = []
    for t, role in db_teams_roles:
        member_count = (await db.execute(select(func.count(TeamMember.id)).where(TeamMember.team_id == t.id))).scalar() or 0
        task_count = (await db.execute(select(func.count(Task.id)).where(Task.team_id == t.id))).scalar() or 0
        teams.append(AdminTeamListItem(
            id=str(t.id),
            name=t.name,
            owner=AdminTeamOwner(
                id=str(t.owner.id),
                full_name=t.owner.full_name,
                email=t.owner.email
            ) if t.owner else AdminTeamOwner(id="", full_name="Unknown", email="unknown"),
            member_count=member_count,
            task_count=task_count,
            created_at=t.created_at,
            status=getattr(t, "status", "active"),
            role=str(role.value if hasattr(role, 'value') else role)
        ))

    # Get user's created tasks count
    created_tasks_count = (await db.execute(select(func.count(Task.id)).where(Task.created_by_id == user_id))).scalar() or 0

    # Get user's recent activities
    activity_query = (
        select(ActivityLog, User.email.label("user_email"), Team.name.label("team_name"))
        .outerjoin(User, ActivityLog.user_id == User.id)
        .outerjoin(Team, ActivityLog.team_id == Team.id)
        .where(ActivityLog.user_id == user_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(20)
    )
    activities_result = await db.execute(activity_query)
    rows = activities_result.all()
    from app.schemas.admin import AdminLogItem
    activities = []
    for log, u_email, t_name in rows:
        activities.append(AdminLogItem(
            id=str(log.id),
            team_id=str(log.team_id),
            user_id=str(log.user_id) if log.user_id else None,
            action=log.action.value if isinstance(log.action, AdminActionEnum) else str(log.action),
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            metadata_=log.metadata_,
            created_at=log.created_at,
            user_email=u_email,
            team_name=t_name
        ))

    # Get user's rewards
    rewards_query = (
        select(Reward, Team.name.label("team_name"))
        .outerjoin(Team, Reward.team_id == Team.id)
        .where(Reward.user_id == user_id)
        .order_by(Reward.created_at.desc())
    )
    rewards_result = await db.execute(rewards_query)
    rewards_rows = rewards_result.all()
    
    total_points = sum(reward.points for reward, _ in rewards_rows)
    total_badges = len(rewards_rows)
    badges = [
        AdminUserBadge(
            id=str(reward.id),
            badge_type=reward.badge_type,
            points=reward.points,
            awarded_at=reward.created_at,
            team_name=team_name
        ) for reward, team_name in rewards_rows
    ]

    return AdminUserDetailResponse(
        user={
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "is_active": user.is_active,
            "is_superuser": user.is_superuser,
            "force_password_reset": bool(getattr(user, "force_password_reset", False)),
            "two_factor_required": bool(getattr(user, "two_factor_required", False)),
            "created_at": user.created_at,
            "team_count": len(teams),
        },
        teams=teams,
        activities=activities,
        created_tasks_count=created_tasks_count,
        last_login_at=user.last_login_at,
        total_points=total_points,
        total_badges=total_badges,
        badges=badges
    )

class AdminAwardRequest(BaseModel):
    team_id: str
    badge_type: str
    points: Optional[int] = None
    reason: Optional[str] = None

@router.post("/users/{user_id}/award")
async def admin_award_badge(
    user_id: str,
    reward_data: AdminAwardRequest,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db)
):
    """Admin endpoint to award a badge to a user."""
    # check user exists
    user_result = await db.execute(select(User).where(User.id == user_id))
    if not user_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="KullanÄ±cÄ± bulunamadÄ±")
        
    from app.api.v1.rewards import BADGE_POINTS
    points = BADGE_POINTS.get(reward_data.badge_type.upper(), reward_data.points or 50)
    
    new_reward = Reward(
        user_id=user_id,
        team_id=reward_data.team_id,
        badge_type=reward_data.badge_type,
        points=points,
        reason=reward_data.reason or "Admin tarafÄ±ndan verildi",
    )
    db.add(new_reward)
    
    audit_log = ActivityLog(
        user_id=admin.id,
        action="admin_awarded_badge",
        entity_type="user",
        entity_id=user_id,
        team_id=reward_data.team_id,
        metadata_={"badge_type": reward_data.badge_type, "points": points}
    )
    db.add(audit_log)
    log_admin_action(db, str(admin.id), "admin_awarded_badge", "user", user_id, {"badge_type": reward_data.badge_type, "points": points})
    
    await db.commit()
    return {"message": "Rozet/Puan baÅŸarÄ±yla eklendi", "points": points}

@router.post("/users/bulk-action")
async def admin_bulk_user_action(
    request: BulkActionRequest,
    admin: Annotated[User, Depends(require_superuser)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Perform bulk actions on multiple users."""
    if not request.user_ids:
        return {"message": "Ä°ÅŸlem yapÄ±lacak kullanÄ±cÄ± seÃ§ilmedi", "updated": 0}

    valid_actions = [
        "suspend", "activate", "make_admin", "remove_admin",
        "role_change", "force_2fa", "send_reset_mail", "force_password_reset",
    ]
    if request.action not in valid_actions:
        raise HTTPException(status_code=400, detail="GeÃ§ersiz iÅŸlem")

    query = select(User).where(User.id.in_(request.user_ids))
    result = await db.execute(query)
    users = result.scalars().all()
    
    updated_count = 0
    for user in users:
        # Check self-restrictions
        if str(admin.id) == str(user.id) and request.action in ["suspend", "make_admin", "remove_admin", "role_change"]:
            continue
            
        changes = False
        if request.action == "suspend" and user.is_active:
            user.is_active = False
            changes = True
            audit_action = "admin_user_suspended"
        elif request.action == "activate" and not user.is_active:
            user.is_active = True
            changes = True
            audit_action = "admin_user_activated"
        elif request.action == "make_admin" and not user.is_superuser:
            user.is_superuser = True
            changes = True
            audit_action = "admin_superuser_granted"
        elif request.action == "remove_admin" and user.is_superuser:
            user.is_superuser = False
            changes = True
            audit_action = "admin_superuser_revoked"
        elif request.action == "role_change":
            target_role = (request.role or "").strip().lower()
            if target_role not in {"admin", "user"}:
                raise HTTPException(status_code=400, detail="role_change iÃƒÂ§in role=admin|user gÃƒÂ¶nderin")
            new_is_superuser = target_role == "admin"
            if user.is_superuser != new_is_superuser:
                user.is_superuser = new_is_superuser
                changes = True
                audit_action = "admin_superuser_granted" if new_is_superuser else "admin_superuser_revoked"
        elif request.action == "force_2fa":
            pref = _user_pref_dict(user)
            pref["two_factor_required"] = True
            user.preferences = pref
            user.two_factor_required = True
            changes = True
            audit_action = "admin_force_2fa_updated"
        elif request.action == "force_password_reset":
            user.force_password_reset = True
            changes = True
            audit_action = "admin_force_password_reset"
        elif request.action == "send_reset_mail":
            # simulated reset flow: force reset + email notification
            user.force_password_reset = True
            changes = True
            audit_action = "admin_force_password_reset"
            
        if changes:
            updated_count += 1
            db.add(user)
            audit_log = ActivityLog(
                user_id=admin.id,
                action=audit_action,
                entity_type="user",
                entity_id=user.id,
                team_id=_safe_team_id_for_activity(user),
                metadata_={"email": user.email, "bulk": True, "action": request.action}
            )
            db.add(audit_log)
            log_admin_action(db, str(admin.id), audit_action, "user", str(user.id), {
                "email": user.email, "bulk": True, "action": request.action, "role": request.role
            })
            
            # Send simulated email asynchronously
            is_active_change = user.is_active if request.action in ["suspend", "activate"] else None
            is_superuser_change = user.is_superuser if request.action in ["make_admin", "remove_admin", "role_change"] else None
            send_account_status_email.delay(user.email, is_active_change, is_superuser_change)

    if updated_count > 0:
        await db.commit()
        invalidate_admin_stats_cache(background_tasks)

    return {"message": f"{updated_count} kullanÄ±cÄ± baÅŸarÄ±yla gÃ¼ncellendi.", "updated": updated_count}


@router.get("/team-license-overview", response_model=AdminTeamLicenseResponse)
async def admin_team_license_overview(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    settings_obj, current_settings = await _load_system_settings(db)
    _ = settings_obj
    member_limit = int(current_settings.get("team_member_limit", 25) or 25)

    teams = (await db.execute(select(Team).options(selectinload(Team.owner)))).scalars().all()
    items: list[AdminTeamLicenseItem] = []
    for team in teams:
        member_count = (await db.execute(select(func.count(TeamMember.id)).where(TeamMember.team_id == team.id))).scalar() or 0
        task_count = (await db.execute(select(func.count(Task.id)).where(Task.team_id == team.id))).scalar() or 0

        has_ai = ((await db.execute(select(func.count(AiSuggestion.id)).where(AiSuggestion.team_id == team.id))).scalar() or 0) > 0
        has_risk = ((await db.execute(select(func.count(RiskScenario.id)).where(RiskScenario.team_id == team.id))).scalar() or 0) > 0
        has_workflow = ((await db.execute(select(func.count(WorkflowNode.id)).where(WorkflowNode.team_id == team.id))).scalar() or 0) > 0
        has_sprint = ((await db.execute(select(func.count(Sprint.id)).where(Sprint.team_id == team.id))).scalar() or 0) > 0
        # NOTE: time_entries.task_id may be stored as VARCHAR in existing DBs,
        # while tasks.id is UUID. Compare via string cast to avoid UUID=VARCHAR error.
        has_time = ((await db.execute(
            select(func.count(TimeEntry.id))
            .join(Task, cast(Task.id, String) == TimeEntry.task_id)
            .where(Task.team_id == team.id)
        )).scalar() or 0) > 0

        modules: list[str] = []
        if has_ai:
            modules.append("ai")
        if has_risk:
            modules.append("risk")
        if has_workflow:
            modules.append("workflow")
        if has_sprint:
            modules.append("sprint")
        if has_time:
            modules.append("time_tracking")

        fill_ratio = round((member_count / member_limit) * 100, 2) if member_limit > 0 else 0.0
        items.append(
            AdminTeamLicenseItem(
                team_id=str(team.id),
                team_name=team.name,
                owner_email=team.owner.email if team.owner else None,
                member_count=int(member_count),
                member_limit=member_limit,
                member_fill_ratio=fill_ratio,
                modules=modules,
                active_module_count=len(modules),
                task_count=int(task_count),
            )
        )

    return AdminTeamLicenseResponse(generated_at=datetime.utcnow(), items=items)


@router.post("/announcements/schedule", response_model=AdminAnnouncementItem)
async def admin_schedule_announcement(
    payload: AdminAnnouncementCreate,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    target_type = (payload.target_type or "").strip().lower()
    if target_type not in {"all", "team"}:
        raise HTTPException(status_code=400, detail="target_type all|team olmalı")
    if target_type == "team" and not payload.target_team_id:
        raise HTTPException(status_code=400, detail="Takım hedefi için target_team_id zorunlu")

    if target_type == "team":
        team = (await db.execute(select(Team).where(Team.id == payload.target_team_id))).scalar_one_or_none()
        if not team:
            raise HTTPException(status_code=404, detail="Hedef takım bulunamadı")

    if payload.scheduled_for <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="scheduled_for gelecekte bir tarih olmalı")

    announcement = AnnouncementSchedule(
        title=payload.title.strip(),
        message=payload.message.strip(),
        target_type=target_type,
        target_team_id=payload.target_team_id if target_type == "team" else None,
        scheduled_for=payload.scheduled_for,
        status="scheduled",
        created_by_admin_id=str(admin.id),
    )
    db.add(announcement)
    await db.commit()
    await db.refresh(announcement)

    dispatch_scheduled_announcement.apply_async(args=[str(announcement.id)], eta=payload.scheduled_for)

    log_admin_action(db, str(admin.id), "admin_announcement_scheduled", "announcement", str(announcement.id), {
        "target_type": target_type,
        "target_team_id": payload.target_team_id,
        "scheduled_for": payload.scheduled_for.isoformat(),
    })
    await db.commit()

    return AdminAnnouncementItem(
        id=str(announcement.id),
        title=announcement.title,
        message=announcement.message,
        target_type=announcement.target_type,
        target_team_id=str(announcement.target_team_id) if announcement.target_team_id else None,
        scheduled_for=announcement.scheduled_for,
        status=announcement.status,
        created_by_admin_id=str(announcement.created_by_admin_id),
        sent_at=announcement.sent_at,
        created_at=announcement.created_at,
    )


@router.get("/announcements/schedule", response_model=AdminAnnouncementListResponse)
async def admin_list_scheduled_announcements(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    rows = (
        await db.execute(
            select(AnnouncementSchedule)
            .order_by(AnnouncementSchedule.scheduled_for.desc())
            .limit(30)
        )
    ).scalars().all()

    items = [
        AdminAnnouncementItem(
            id=str(row.id),
            title=row.title,
            message=row.message,
            target_type=row.target_type,
            target_team_id=str(row.target_team_id) if row.target_team_id else None,
            scheduled_for=row.scheduled_for,
            status=row.status,
            created_by_admin_id=str(row.created_by_admin_id),
            sent_at=row.sent_at,
            created_at=row.created_at,
        )
        for row in rows
    ]
    return AdminAnnouncementListResponse(items=items)


@router.post("/crisis-mode/enable", response_model=CrisisModeResponse)
async def admin_enable_crisis_mode(
    payload: CrisisModeRequest,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis),
):
    """
    One-click crisis mode:
    - Disable new registration
    - Force 2FA for all active users (optional)
    - Set global announcement banner
    """
    settings_obj, current_values = await _load_system_settings(db)
    if not settings_obj:
        settings_obj = SystemSettings(
            key="global_settings",
            value=dict(SYSTEM_SETTINGS_DEFAULTS),
            description="Global platform settings",
        )
        db.add(settings_obj)

    current_values["registration_enabled"] = False
    current_values["announcement_message"] = payload.banner_message
    settings_obj.value = current_values
    db.add(settings_obj)

    forced_count = 0
    if payload.force_2fa_for_all_users:
        users = (await db.execute(select(User).where(User.is_active == True))).scalars().all()
        for user in users:
            pref = _user_pref_dict(user)
            pref["two_factor_required"] = True
            user.preferences = pref
            if not bool(getattr(user, "two_factor_required", False)):
                forced_count += 1
            user.two_factor_required = True
            db.add(user)

    log_admin_action(
        db,
        str(admin.id),
        AdminActionEnum.UPDATE_SETTINGS,
        "system_settings",
        "global_settings",
        {
            "crisis_mode": True,
            "registration_enabled": False,
            "announcement_message": payload.banner_message,
            "force_2fa_for_all_users": payload.force_2fa_for_all_users,
            "forced_2fa_users": forced_count,
        },
    )
    await db.commit()

    try:
        await redis_client.set("system:settings", json.dumps(current_values))
        message = {"type": "system.settings_updated", "payload": current_values}
        await redis_client.publish("zenmode:system:broadcast", json.dumps(message))
    except Exception:
        pass

    return CrisisModeResponse(
        message="Kriz modu aktif edildi",
        registration_enabled=False,
        forced_2fa_users=forced_count,
        announcement_message=current_values.get("announcement_message"),
    )


@router.get("/team-license-forecast", response_model=LicenseCapacityForecastResponse)
async def admin_team_license_forecast(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Forecast license capacity usage based on last 30 days member growth."""
    _, current_settings = await _load_system_settings(db)
    member_limit = int(current_settings.get("team_member_limit", 25) or 25)
    window_days = 30
    since = datetime.utcnow() - timedelta(days=window_days)

    teams = (await db.execute(select(Team).order_by(Team.created_at.desc()))).scalars().all()
    items: list[LicenseCapacityForecastItem] = []

    for team in teams:
        member_count = (await db.execute(select(func.count(TeamMember.id)).where(TeamMember.team_id == team.id))).scalar() or 0
        recent_added = (
            await db.execute(
                select(func.count(TeamMember.id)).where(
                    TeamMember.team_id == team.id,
                    TeamMember.created_at >= since,
                )
            )
        ).scalar() or 0
        avg_daily_growth = float(recent_added) / float(window_days) if window_days > 0 else 0.0
        remaining = max(member_limit - int(member_count), 0)
        est_days: Optional[int] = None
        if avg_daily_growth > 0:
            est_days = int(round(remaining / avg_daily_growth))
        fill_ratio = round((float(member_count) / float(member_limit) * 100.0), 2) if member_limit > 0 else 0.0

        items.append(
            LicenseCapacityForecastItem(
                team_id=str(team.id),
                team_name=team.name,
                member_count=int(member_count),
                member_limit=member_limit,
                fill_ratio=fill_ratio,
                avg_daily_growth_30d=round(avg_daily_growth, 3),
                estimated_days_to_limit=est_days,
            )
        )

    return LicenseCapacityForecastResponse(generated_at=datetime.utcnow(), items=items)


@router.post("/announcements/simulate", response_model=AnnouncementSimulationResponse)
async def admin_announcement_simulate(
    payload: AnnouncementSimulationRequest,
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Estimate how many users/teams would receive a scheduled announcement."""
    target_type = (payload.target_type or "").strip().lower()
    if target_type not in {"all", "team"}:
        raise HTTPException(status_code=400, detail="target_type all|team olmalı")

    if target_type == "all":
        team_count = (await db.execute(select(func.count(Team.id)).where(Team.status != "deleted"))).scalar() or 0
        user_count = (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar() or 0
        return AnnouncementSimulationResponse(
            estimated_reach_users=int(user_count),
            estimated_reach_teams=int(team_count),
            target_type="all",
            target_team_id=None,
        )

    if not payload.target_team_id:
        raise HTTPException(status_code=400, detail="team hedefi için target_team_id zorunlu")

    team_exists = (await db.execute(select(Team.id).where(Team.id == payload.target_team_id))).scalar_one_or_none()
    if not team_exists:
        raise HTTPException(status_code=404, detail="Takım bulunamadı")
    user_count = (
        await db.execute(
            select(func.count(func.distinct(TeamMember.user_id))).where(TeamMember.team_id == payload.target_team_id)
        )
    ).scalar() or 0

    return AnnouncementSimulationResponse(
        estimated_reach_users=int(user_count),
        estimated_reach_teams=1,
        target_type="team",
        target_team_id=str(payload.target_team_id),
    )


@router.get("/scorecard", response_model=AdminScorecardResponse)
async def admin_scorecard(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Weekly admin impact scorecard."""
    now = datetime.utcnow()
    week_start = now - timedelta(days=now.weekday())
    week_start = datetime(week_start.year, week_start.month, week_start.day)
    week_end = week_start + timedelta(days=7)

    resolved_security = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.status == "resolved",
                SecurityEvent.resolved_at >= week_start,
                SecurityEvent.resolved_at < week_end,
            )
        )
    ).scalar() or 0

    mitigated_high_risk = (
        await db.execute(
            select(func.count(SecurityEvent.id)).where(
                SecurityEvent.status == "resolved",
                SecurityEvent.severity.in_(["high", "critical"]),
                SecurityEvent.resolved_at >= week_start,
                SecurityEvent.resolved_at < week_end,
            )
        )
    ).scalar() or 0

    completed_bulk_actions = (
        await db.execute(
            select(func.count(AdminAuditLog.id)).where(
                AdminAuditLog.created_at >= week_start,
                AdminAuditLog.created_at < week_end,
                AdminAuditLog.action.in_(
                    [
                        AdminActionEnum.SUSPEND_USER,
                        AdminActionEnum.ACTIVATE_USER,
                        AdminActionEnum.GRANT_SUPERUSER,
                        AdminActionEnum.REVOKE_SUPERUSER,
                        AdminActionEnum.FORCE_2FA,
                        AdminActionEnum.FORCE_PASSWORD_RESET,
                    ]
                ),
            )
        )
    ).scalar() or 0

    return AdminScorecardResponse(
        week_start=week_start,
        week_end=week_end,
        resolved_security_events_week=int(resolved_security),
        mitigated_high_risk_events_week=int(mitigated_high_risk),
        completed_bulk_actions_week=int(completed_bulk_actions),
    )


@router.get("/preferences", response_model=AdminPreferencesResponse)
async def admin_get_preferences(
    admin: Annotated[User, Depends(require_superuser)],
):
    """Return persisted admin dashboard preferences for current admin user."""
    prefs = _user_pref_dict(admin)
    table_prefs = prefs.get("admin_dashboard_table")
    if not isinstance(table_prefs, dict):
        table_prefs = _default_admin_dashboard_table_preferences()
    merged = _default_admin_dashboard_table_preferences()
    merged.update(table_prefs)
    return AdminPreferencesResponse(dashboard_table=merged)


@router.patch("/preferences", response_model=AdminPreferencesResponse)
async def admin_update_preferences(
    payload: AdminPreferencesUpdate,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Persist admin dashboard preferences for current admin user."""
    prefs = _user_pref_dict(admin)
    prefs["admin_dashboard_table"] = payload.dashboard_table.model_dump()
    admin.preferences = prefs
    db.add(admin)
    log_admin_action(
        db,
        str(admin.id),
        AdminActionEnum.UPDATE_SETTINGS,
        "admin_preferences",
        str(admin.id),
        {"section": "admin_dashboard_table"},
    )
    await db.commit()

    merged = _default_admin_dashboard_table_preferences()
    merged.update(prefs.get("admin_dashboard_table") or {})
    return AdminPreferencesResponse(dashboard_table=merged)


@router.get("/security/risk-heatmap", response_model=AdminRiskHeatmapResponse)
async def admin_security_risk_heatmap(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    days: int = 7,
):
    """
    Risk heatmap and hourly timeline:
    - Heatmap: daily x hourly density for last N days
    - Timeline: hourly risk for last 24 hours
    """
    safe_days = min(max(days, 3), 14)
    now = datetime.utcnow()
    start_day = datetime(now.year, now.month, now.day) - timedelta(days=safe_days - 1)

    rows = (
        await db.execute(
            select(SecurityEvent.occurred_at, SecurityEvent.severity, SecurityEvent.event_type).where(
                SecurityEvent.occurred_at >= start_day
            )
        )
    ).all()

    heatmap_index: dict[str, list[int]] = {}
    heatmap_events: dict[str, list[int]] = {}
    for day_offset in range(safe_days):
        current_day = start_day + timedelta(days=day_offset)
        day_key = current_day.strftime("%Y-%m-%d")
        heatmap_index[day_key] = [0 for _ in range(24)]
        heatmap_events[day_key] = [0 for _ in range(24)]

    timeline_scores = [0 for _ in range(24)]
    timeline_events = [0 for _ in range(24)]
    timeline_start = now - timedelta(hours=23)
    timeline_hours = []
    for i in range(24):
        marker = timeline_start + timedelta(hours=i)
        timeline_hours.append(datetime(marker.year, marker.month, marker.day, marker.hour))

    for occurred_at, severity, event_type in rows:
        ts = occurred_at.replace(tzinfo=None) if getattr(occurred_at, "tzinfo", None) else occurred_at
        day_key = ts.strftime("%Y-%m-%d")
        if day_key not in heatmap_index:
            continue
        base = 1
        if severity == "high":
            base += 2
        elif severity == "critical":
            base += 4
        if str(event_type).startswith("LOGIN_FAILED"):
            base += 1
        if "BLOCKED" in str(event_type):
            base += 2
        hour_idx = ts.hour
        heatmap_index[day_key][hour_idx] += base
        heatmap_events[day_key][hour_idx] += 1

        ts_hour = datetime(ts.year, ts.month, ts.day, ts.hour)
        if ts_hour >= timeline_hours[0]:
            timeline_idx = int((ts_hour - timeline_hours[0]).total_seconds() // 3600)
            if 0 <= timeline_idx < 24:
                timeline_scores[timeline_idx] += base
                timeline_events[timeline_idx] += 1

    day_rows: list[AdminRiskHeatmapDayRow] = []
    for day_offset in range(safe_days):
        current_day = start_day + timedelta(days=day_offset)
        day_key = current_day.strftime("%Y-%m-%d")
        day_rows.append(
            AdminRiskHeatmapDayRow(
                day_key=day_key,
                day_label=current_day.strftime("%d.%m"),
                hourly_scores=heatmap_index[day_key],
                hourly_events=heatmap_events[day_key],
            )
        )

    timeline: list[AdminRiskTimelinePoint] = []
    for idx, marker in enumerate(timeline_hours):
        timeline.append(
            AdminRiskTimelinePoint(
                hour_label=marker.strftime("%H:00"),
                risk_score=timeline_scores[idx],
                event_count=timeline_events[idx],
            )
        )

    return AdminRiskHeatmapResponse(
        generated_at=now,
        days=day_rows,
        timeline=timeline,
    )

@router.get("/logs", response_model=AdminLogListResponse)
async def admin_list_logs(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    page: int = 1,
    size: int = 50,
):
    """List administrative and system activity logs."""
    from app.schemas.admin import AdminLogListResponse, AdminLogItem
    
    offset = (page - 1) * size
    
    # Query counting all logs
    count_query = select(func.count(ActivityLog.id))
    total_count = (await db.execute(count_query)).scalar() or 0
    
    # Fetch logs with user and team joined
    query = (
        select(ActivityLog, User.email.label("user_email"), Team.name.label("team_name"))
        .outerjoin(User, ActivityLog.user_id == User.id)
        .outerjoin(Team, ActivityLog.team_id == Team.id)
        .order_by(ActivityLog.created_at.desc())
        .offset(offset)
        .limit(size)
    )
    
    result = await db.execute(query)
    rows = result.all()
    
    items = []
    for log, u_email, t_name in rows:
        items.append(AdminLogItem(
            id=str(log.id),
            team_id=str(log.team_id),
            user_id=str(log.user_id) if log.user_id else None,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            metadata_=log.metadata_,
            created_at=log.created_at,
            user_email=u_email,
            team_name=t_name
        ))
        
    return AdminLogListResponse(
        items=items,
        total=total_count,
        page=page,
        size=size
    )


@router.patch("/users/{user_id}")
async def update_user(
    user_id: str,
    update_data: AdminUserUpdate,
    admin: Annotated[User, Depends(require_superuser)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Update a user's security/admin related state."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if user is None:
        raise HTTPException(status_code=404, detail="KullanÄ±cÄ± bulunamadÄ±")

    changes_made = False
    profile_changes: dict = {}

    if update_data.email is not None:
        new_email = update_data.email.strip().lower()
        if not new_email:
            raise HTTPException(status_code=400, detail="Email bos olamaz")
        if new_email != user.email:
            old_email = user.email
            existing = (
                await db.execute(
                    select(User.id).where(func.lower(User.email) == new_email, User.id != user.id)
                )
            ).scalar_one_or_none()
            if existing:
                raise HTTPException(status_code=400, detail="Bu email zaten kullaniliyor")
            user.email = new_email
            profile_changes["email"] = {"before": old_email, "after": new_email}
            changes_made = True

    if update_data.full_name is not None:
        new_full_name = update_data.full_name.strip()
        if not new_full_name:
            raise HTTPException(status_code=400, detail="Ad Soyad bos olamaz")
        if new_full_name != user.full_name:
            old_full_name = user.full_name
            user.full_name = new_full_name
            profile_changes["full_name"] = {"before": old_full_name, "after": new_full_name}
            changes_made = True

    if profile_changes:
        db.add(
            ActivityLog(
                user_id=admin.id,
                action="admin_user_profile_updated",
                entity_type="user",
                entity_id=user.id,
                team_id=_safe_team_id_for_activity(user),
                metadata_=profile_changes,
            )
        )
        log_admin_action(
            db,
            str(admin.id),
            AdminActionEnum.UPDATE_SETTINGS,
            "user_profile",
            str(user.id),
            {"fields": profile_changes},
        )

    if update_data.is_active is not None and update_data.is_active != user.is_active:
        if str(admin.id) == user_id and not update_data.is_active:
            raise HTTPException(
                status_code=400,
                detail="Kendi hesabÄ±nÄ±zÄ± pasif yapamazsÄ±nÄ±z",
            )
        user.is_active = update_data.is_active
        changes_made = True
        
        # Log active status change
        action_name = "admin_user_activated" if user.is_active else "admin_user_suspended"
        audit_log = ActivityLog(
            user_id=admin.id,
            action=action_name,
            entity_type="user",
            entity_id=user.id,
            team_id=_safe_team_id_for_activity(user),
            metadata_={"email": user.email}
        )
        db.add(audit_log)
        log_admin_action(db, str(admin.id), action_name, "user", str(user.id), {"email": user.email})

    if update_data.is_superuser is not None and update_data.is_superuser != user.is_superuser:
        if str(admin.id) == user_id:
            raise HTTPException(
                status_code=400,
                detail="Kendi superuser durumunuzu deÄŸiÅŸtiremezsiniz",
            )
        user.is_superuser = update_data.is_superuser
        changes_made = True
        
        # Log superuser status change
        action_name = "admin_superuser_granted" if user.is_superuser else "admin_superuser_revoked"
        audit_log = ActivityLog(
            user_id=admin.id,
            action=action_name,
            entity_type="user",
            entity_id=user.id,
            team_id=_safe_team_id_for_activity(user),
            metadata_={"email": user.email}
        )
        db.add(audit_log)
        log_admin_action(db, str(admin.id), action_name, "user", str(user.id), {"email": user.email})

    if update_data.two_factor_required is not None and update_data.two_factor_required != bool(getattr(user, "two_factor_required", False)):
        pref = _user_pref_dict(user)
        pref["two_factor_required"] = update_data.two_factor_required
        user.preferences = pref
        user.two_factor_required = update_data.two_factor_required
        changes_made = True
        action_name = "admin_force_2fa_updated"
        db.add(ActivityLog(
            user_id=admin.id,
            action=action_name,
            entity_type="user",
            entity_id=user.id,
            team_id=_safe_team_id_for_activity(user),
            metadata_={"email": user.email, "two_factor_required": update_data.two_factor_required}
        ))
        log_admin_action(db, str(admin.id), action_name, "user", str(user.id), {
            "email": user.email, "two_factor_required": update_data.two_factor_required
        })

    if update_data.force_password_reset is not None and update_data.force_password_reset != bool(getattr(user, "force_password_reset", False)):
        user.force_password_reset = update_data.force_password_reset
        changes_made = True
        action_name = "admin_force_password_reset"
        db.add(ActivityLog(
            user_id=admin.id,
            action=action_name,
            entity_type="user",
            entity_id=user.id,
            team_id=_safe_team_id_for_activity(user),
            metadata_={"email": user.email, "force_password_reset": update_data.force_password_reset}
        ))
        log_admin_action(db, str(admin.id), action_name, "user", str(user.id), {
            "email": user.email, "force_password_reset": update_data.force_password_reset
        })

    if changes_made:
        db.add(user)
        await db.commit()
        await db.refresh(user)
        invalidate_admin_stats_cache(background_tasks)
        
        # Trigger email notification task asynchronously
        is_active_change = update_data.is_active if update_data.is_active is not None else None
        is_superuser_change = update_data.is_superuser if update_data.is_superuser is not None else None
        send_account_status_email.delay(user.email, is_active_change, is_superuser_change)

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "is_superuser": user.is_superuser,
        "force_password_reset": bool(getattr(user, "force_password_reset", False)),
        "two_factor_required": bool(getattr(user, "two_factor_required", False)),
    }



@router.get("/teams", response_model=AdminTeamListResponse)
async def admin_list_teams(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    page: int = 1,
    size: int = 20,
    search: Optional[str] = None,
    order_by: str = "created_at",
    direction: str = "desc"
):
    """List all teams with pagination and optional search."""
    # Build query
    query = select(Team).options(selectinload(Team.owner))
    
    if search:
        query = query.join(Team.owner).where(
            func.lower(Team.name).contains(search.lower()) |
            func.lower(User.email).contains(search.lower())
        )
    
    # Get total count
    count_query = select(func.count()).select_from(query.subquery())
    total_count = (await db.execute(count_query)).scalar() or 0
    
    # Sorting
    sort_column = getattr(Team, order_by, Team.created_at)
    if direction.lower() == "desc":
        sort_column = sort_column.desc()
    else:
        sort_column = sort_column.asc()
        
    query = query.order_by(sort_column).offset((page - 1) * size).limit(size)
    
    result = await db.execute(query)
    teams = result.scalars().all()
    
    # For each team, get member and task counts (optimize later if N+1 is too slow, but fine for pagination size)
    items = []
    for t in teams:
        member_count = (await db.execute(select(func.count(TeamMember.id)).where(TeamMember.team_id == t.id))).scalar() or 0
        task_count = (await db.execute(select(func.count(Task.id)).where(Task.team_id == t.id))).scalar() or 0
        
        items.append(AdminTeamListItem(
            id=str(t.id),
            name=t.name,
            owner=AdminTeamOwner(
                id=str(t.owner.id),
                full_name=t.owner.full_name,
                email=t.owner.email
            ) if t.owner else AdminTeamOwner(id="", full_name="Unknown", email="unknown"),
            member_count=member_count,
            task_count=task_count,
            created_at=t.created_at,
            status=getattr(t, "status", "active"),
            deleted_at=getattr(t, "deleted_at", None)
        ))
        
    return AdminTeamListResponse(
        items=items,
        total=total_count,
        page=page,
        size=size
    )


@router.get("/teams/{team_id}", response_model=AdminTeamDetailResponse)
async def admin_get_team_detail(
    team_id: str,
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
):
    """Get detailed information about a team."""
    result = await db.execute(select(Team).where(Team.id == team_id).options(selectinload(Team.owner)))
    team = result.scalar_one_or_none()
    
    if not team:
        raise HTTPException(status_code=404, detail="TakÄ±m bulunamadÄ±")
        
    # Team members
    member_result = await db.execute(select(TeamMember).where(TeamMember.team_id == team_id).options(selectinload(TeamMember.user)))
    db_members = member_result.scalars().all()
    
    members = []
    for m in db_members:
        members.append(AdminTeamMemberInfo(
            id=str(m.id),
            user_id=str(m.user_id),
            full_name=m.user.full_name if m.user else "Bilinmeyen KullanÄ±cÄ±",
            email=m.user.email if m.user else "",
            role=str(m.role.value if hasattr(m.role, 'value') else m.role),
            created_at=m.created_at
        ))
        
    # Column Stats
    col_result = await db.execute(select(Column).where(Column.team_id == team_id))
    db_columns = col_result.scalars().all()
    
    columns_stats = []
    for c in db_columns:
        task_count = (await db.execute(select(func.count(Task.id)).where(Task.column_id == c.id))).scalar() or 0
        columns_stats.append(AdminTeamColumnStat(
            id=str(c.id),
            title=c.title,
            task_count=task_count
        ))
        
    # Task count (total)
    total_task_count = (await db.execute(select(func.count(Task.id)).where(Task.team_id == team_id))).scalar() or 0
    
    # 30 days activity
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    activity_count = (await db.execute(
        select(func.count(ActivityLog.id))
        .where(ActivityLog.team_id == team_id)
        .where(ActivityLog.created_at >= thirty_days_ago)
    )).scalar() or 0

    # Activity distribution for charts
    activity_dist_result = await db.execute(
        select(User.full_name, func.count(ActivityLog.id))
        .join(ActivityLog, ActivityLog.user_id == User.id)
        .where(ActivityLog.team_id == team_id)
        .where(ActivityLog.created_at >= thirty_days_ago)
        .group_by(User.full_name)
    )
    dist_rows = activity_dist_result.all()
    activity_distribution = [{"name": row[0] or "Bilinmeyen", "count": row[1]} for row in dist_rows]

    return AdminTeamDetailResponse(
        id=str(team.id),
        name=team.name,
        description=team.description,
        industry=team.industry,
        owner=AdminTeamOwner(
            id=str(team.owner.id),
            full_name=team.owner.full_name,
            email=team.owner.email
        ) if team.owner else AdminTeamOwner(id="", full_name="Unknown", email="unknown"),
        member_count=len(members),
        task_count=total_task_count,
        created_at=team.created_at,
        updated_at=team.updated_at,
        recent_activity_count=activity_count,
        status=getattr(team, "status", "active"),
        members=members,
        columns_stats=columns_stats,
        activity_distribution=activity_distribution
    )


@router.delete("/teams/{team_id}")
async def admin_delete_team(
    team_id: str,
    admin: Annotated[User, Depends(require_superuser)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Soft delete a team and cascade to tasks, columns."""
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    
    if not team:
        raise HTTPException(status_code=404, detail="TakÄ±m bulunamadÄ±")
    
    if team.status == "deleted":
        raise HTTPException(status_code=400, detail="Bu takÄ±m zaten silinmiÅŸ durumda")
        
    now = datetime.utcnow()
    
    # 1. Soft-delete the team
    team.status = "deleted"
    team.deleted_at = now
    db.add(team)
    
    # 2. Soft-delete all tasks belonging to this team
    tasks_result = await db.execute(
        select(Task).where(Task.team_id == team_id, Task.deleted_at.is_(None))
    )
    tasks = tasks_result.scalars().all()
    for task in tasks:
        task.deleted_at = now
        db.add(task)
    
    # 3. Soft-delete all columns belonging to this team
    columns_result = await db.execute(
        select(Column).where(Column.team_id == team_id, Column.deleted_at.is_(None))
    )
    columns = columns_result.scalars().all()
    for col in columns:
        col.deleted_at = now
        db.add(col)
    
    # Audit log with cascade details
    audit_log = ActivityLog(
        team_id=team.id,
        user_id=admin.id,
        action="admin_team_deleted",
        entity_type="team",
        entity_id=team.id,
        metadata_={
            "team_name": team.name,
            "tasks_affected": len(tasks),
            "columns_affected": len(columns),
        }
    )
    db.add(audit_log)
    log_admin_action(db, str(admin.id), "admin_team_deleted", "team", str(team.id), {
        "team_name": team.name,
        "tasks_affected": len(tasks),
        "columns_affected": len(columns),
    })
    await db.commit()
    
    invalidate_admin_stats_cache(background_tasks)
    
    return {
        "message": f"TakÄ±m baÅŸarÄ±yla silindi. {len(tasks)} gÃ¶rev, {len(columns)} kolon etkilendi.",
        "status": team.status,
        "tasks_affected": len(tasks),
        "columns_affected": len(columns),
    }


@router.post("/teams/{team_id}/restore")
async def admin_restore_team(
    team_id: str,
    admin: Annotated[User, Depends(require_superuser)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Restore a soft deleted team and cascade-restore tasks, columns."""
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    
    if not team:
        raise HTTPException(status_code=404, detail="TakÄ±m bulunamadÄ±")
    
    if team.status != "deleted":
        raise HTTPException(status_code=400, detail="Bu takÄ±m silinmiÅŸ durumda deÄŸil")
    
    deleted_at_threshold = team.deleted_at
    
    # 1. Restore the team
    team.status = "active"
    team.deleted_at = None
    db.add(team)
    
    # 2. Restore tasks that were deleted at the same time as the team
    tasks_restored = 0
    if deleted_at_threshold:
        tasks_result = await db.execute(
            select(Task).where(
                Task.team_id == team_id,
                Task.deleted_at == deleted_at_threshold
            )
        )
        tasks = tasks_result.scalars().all()
        for task in tasks:
            task.deleted_at = None
            db.add(task)
        tasks_restored = len(tasks)
    
    # 3. Restore columns that were deleted at the same time as the team
    columns_restored = 0
    if deleted_at_threshold:
        columns_result = await db.execute(
            select(Column).where(
                Column.team_id == team_id,
                Column.deleted_at == deleted_at_threshold
            )
        )
        columns = columns_result.scalars().all()
        for col in columns:
            col.deleted_at = None
            db.add(col)
        columns_restored = len(columns)
    
    # Audit log
    audit_log = ActivityLog(
        team_id=team.id,
        user_id=admin.id,
        action="admin_team_restored",
        entity_type="team",
        entity_id=team.id,
        metadata_={
            "team_name": team.name,
            "tasks_restored": tasks_restored,
            "columns_restored": columns_restored,
        }
    )
    db.add(audit_log)
    log_admin_action(db, str(admin.id), "admin_team_restored", "team", str(team.id), {
        "team_name": team.name,
        "tasks_restored": tasks_restored,
        "columns_restored": columns_restored,
    })
    await db.commit()
    
    invalidate_admin_stats_cache(background_tasks)
    
    return {
        "message": f"TakÄ±m baÅŸarÄ±yla kurtarÄ±ldÄ±. {tasks_restored} gÃ¶rev, {columns_restored} kolon geri yÃ¼klendi.",
        "status": team.status,
        "tasks_restored": tasks_restored,
        "columns_restored": columns_restored,
    }


@router.patch("/teams/{team_id}/freeze")
async def admin_freeze_team(
    team_id: str,
    freeze_update: AdminTeamFreezeUpdate,
    admin: Annotated[User, Depends(require_superuser)],
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Freeze or unfreeze a team."""
    result = await db.execute(select(Team).where(Team.id == team_id).options(selectinload(Team.members)))
    team = result.scalar_one_or_none()
    
    if not team:
        raise HTTPException(status_code=404, detail="TakÄ±m bulunamadÄ±")
    
    if team.status == "deleted":
        raise HTTPException(status_code=400, detail="SilinmiÅŸ takÄ±mlar dondurulup Ã§Ã¶zÃ¼lemez. Ã–nce kurtarma iÅŸlemi yapÄ±n.")
        
    team.status = "frozen" if freeze_update.is_frozen else "active"
    
    # Audit log
    action_name = "admin_team_frozen" if freeze_update.is_frozen else "admin_team_unfrozen"
    audit_log = ActivityLog(
        team_id=team.id,
        user_id=admin.id,
        action=action_name,
        entity_type="team",
        entity_id=team.id,
        metadata_={"team_name": team.name}
    )
    db.add(audit_log)
    log_admin_action(db, str(admin.id), action_name, "team", str(team.id), {"team_name": team.name})
    db.add(team)
    await db.commit()
    
    invalidate_admin_stats_cache(background_tasks)
    
    # Collect member emails and dispatch notification (async Celery task)
    member_emails = []
    for member in team.members:
        if member.user and hasattr(member.user, "email"):
            member_emails.append(member.user.email)
    
    if member_emails:
        from app.workers.team_tasks import send_team_freeze_notification
        send_team_freeze_notification.delay(
            team_name=team.name,
            team_id=str(team.id),
            is_frozen=freeze_update.is_frozen,
            member_emails=member_emails,
        )
    
    action_label = "donduruldu" if freeze_update.is_frozen else "Ã§Ã¶zÃ¼ldÃ¼"
    return {
        "message": f"TakÄ±m baÅŸarÄ±yla {action_label}. {len(member_emails)} Ã¼yeye bildirim gÃ¶nderildi.",
        "status": team.status,
    }


@router.post("/teams/purge")
async def admin_purge_deleted_teams(
    admin: Annotated[User, Depends(require_superuser)],
):
    """Manually trigger auto-purge of teams deleted more than 30 days ago."""
    from app.workers.team_tasks import auto_purge_deleted_teams
    task = auto_purge_deleted_teams.delay()
    return {
        "message": "Otomatik temizleme gÃ¶revi baÅŸlatÄ±ldÄ±. SonuÃ§lar sistem kayÄ±tlarÄ±nda gÃ¶rÃ¼necektir.",
        "task_id": task.id,
    }


@router.get("/audit-logs", response_model=AdminAuditLogListResponse)
async def admin_get_audit_logs(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    page: int = 1,
    size: int = 50,
    admin_id: Optional[str] = None,
    action: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
):
    """Get admin audit logs with filtering and pagination."""
    query = (
        select(AdminAuditLog, User.email.label("admin_email"))
        .outerjoin(User, AdminAuditLog.admin_user_id == cast(User.id, String))
    )
    
    if admin_id:
        query = query.where(AdminAuditLog.admin_user_id == admin_id)
    if action:
        query = query.where(AdminAuditLog.action == action)
    if date_from:
        query = query.where(AdminAuditLog.created_at >= date_from)
    if date_to:
        query = query.where(AdminAuditLog.created_at <= date_to)
        
    count_query = select(func.count()).select_from(query.subquery())
    total_count = (await db.execute(count_query)).scalar() or 0
    
    query = query.order_by(AdminAuditLog.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(query)
    rows = result.all()
    
    items = []
    for log, email in rows:
        items.append(AdminAuditLogItem(
            id=str(log.id),
            admin_user_id=str(log.admin_user_id),
            action=log.action.value if isinstance(log.action, AdminActionEnum) else str(log.action),
            target_type=log.target_type,
            target_id=str(log.target_id),
            detail=log.detail,
            created_at=log.created_at,
            admin_email=email
        ))

    return AdminAuditLogListResponse(
        items=items,
        total=total_count,
        page=page,
        size=size
    )

@router.get("/settings", response_model=AdminSettingsResponse)
async def admin_get_settings(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Get system settings with Redis caching."""
    cache_key = "system:settings"
    try:
        cached_data = await redis_client.get(cache_key)
        if cached_data:
            return json.loads(cached_data)
    except Exception as e:
        print(f"Redis cache error: {e}")

    _, current_values = await _load_system_settings(db)
        
    try:
        await redis_client.set(cache_key, json.dumps(current_values))
    except Exception as e:
        print(f"Redis cache save error: {e}")
        
    return AdminSettingsResponse(**current_values)

@router.patch("/settings", response_model=AdminSettingsResponse)
async def admin_update_settings(
    settings_update: AdminSettingsUpdate,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Update system settings, update cache, and broadcast."""
    settings_obj, current_values = await _load_system_settings(db)
    previous_values = dict(current_values)

    if not settings_obj:
        settings_obj = SystemSettings(
            key="global_settings",
            value=dict(previous_values),
            description="Global platform settings"
        )
        db.add(settings_obj)
        
    update_data = settings_update.model_dump(exclude_unset=True)
    current_values.update(update_data)
    
    settings_obj.value = current_values
    db.add(settings_obj)
    
    # Log the action (AdminAuditLog is handled by log_admin_action)
    log_admin_action(db, str(admin.id), AdminActionEnum.UPDATE_SETTINGS, "system_settings", "global_settings", update_data)
    
    await db.commit()
    
    # Update cache and broadcast
    cache_key = "system:settings"
    try:
        await redis_client.set(cache_key, json.dumps(current_values))
        message = {
            "type": "system.settings_updated",
            "payload": current_values
        }
        await redis_client.publish("zenmode:system:broadcast", json.dumps(message))
    except Exception as e:
        print(f"Redis cache update/publish error: {e}")
    
    return AdminSettingsResponse(**current_values)


@router.post("/settings/rollback", response_model=AdminSettingsResponse)
async def admin_rollback_settings(
    rollback_request: AdminSettingsRollbackRequest,
    admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis),
):
    """Rollback settings to the state before the selected audit log entry."""
    audit_result = await db.execute(
        select(AdminAuditLog).where(
            AdminAuditLog.id == rollback_request.audit_log_id,
            AdminAuditLog.action == AdminActionEnum.UPDATE_SETTINGS,
        )
    )
    audit_log = audit_result.scalar_one_or_none()
    if not audit_log:
        raise HTTPException(status_code=404, detail="Rollback kaydÄ± bulunamadÄ±")

    detail = audit_log.detail or {}
    before_values = detail.get("before")
    if not isinstance(before_values, dict):
        raise HTTPException(
            status_code=400,
            detail="SeÃ§ilen kayÄ±t rollback iÃ§in yeterli veri iÃ§ermiyor",
        )

    settings_obj, current_values = await _load_system_settings(db)
    if not settings_obj:
        settings_obj = SystemSettings(
            key="global_settings",
            value=dict(SYSTEM_SETTINGS_DEFAULTS),
            description="Global platform settings",
        )
        db.add(settings_obj)

    rollback_target = dict(SYSTEM_SETTINGS_DEFAULTS)
    rollback_target.update(before_values)

    settings_obj.value = rollback_target
    db.add(settings_obj)
    await db.commit()

    try:
        log_admin_action(
            db,
            str(admin.id),
            AdminActionEnum.UPDATE_SETTINGS,
            "system_settings",
            "global_settings",
            {
                "changed_fields": _build_settings_diff(current_values, rollback_target),
                "before": current_values,
                "after": rollback_target,
                "is_rollback": True,
                "rollback_from_audit_log_id": str(audit_log.id),
            },
        )
        await db.commit()
    except Exception as audit_error:
        await db.rollback()
        print(f"Admin settings rollback audit log error: {audit_error}")

    cache_key = "system:settings"
    try:
        await redis_client.set(cache_key, json.dumps(rollback_target))
        message = {"type": "system.settings_updated", "payload": rollback_target}
        await redis_client.publish("zenmode:system:broadcast", json.dumps(message))
    except Exception as cache_error:
        print(f"Redis cache update/publish error: {cache_error}")

    return AdminSettingsResponse(**rollback_target)

@router.get("/settings/history", response_model=AdminAuditLogListResponse)
async def admin_settings_history(
    _admin: Annotated[User, Depends(require_superuser)],
    db: AsyncSession = Depends(get_db),
    page: int = 1,
    size: int = 20,
):
    """Get history of system settings updates."""
    query = (
        select(AdminAuditLog, User.email.label("admin_email"))
        .outerjoin(User, AdminAuditLog.admin_user_id == cast(User.id, String))
        .where(AdminAuditLog.action == AdminActionEnum.UPDATE_SETTINGS)
    )
    
    count_query = select(func.count()).select_from(query.subquery())
    total_count = (await db.execute(count_query)).scalar() or 0
    
    query = query.order_by(AdminAuditLog.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(query)
    rows = result.all()
    
    items = []
    for log, email in rows:
        items.append(AdminAuditLogItem(
            id=str(log.id),
            admin_user_id=str(log.admin_user_id),
            action=log.action.value if isinstance(log.action, AdminActionEnum) else str(log.action),
            target_type=log.target_type,
            target_id=str(log.target_id),
            detail=log.detail,
            created_at=log.created_at,
            admin_email=email
        ))
        
    return AdminAuditLogListResponse(
        items=items,
        total=total_count,
        page=page,
        size=size
    )



