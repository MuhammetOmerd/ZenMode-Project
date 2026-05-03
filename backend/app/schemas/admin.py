from pydantic import BaseModel, ConfigDict
from typing import Any, Dict, List, Optional
from datetime import datetime


class AdminUser(BaseModel):
    id: str
    email: str
    full_name: Optional[str] = None
    is_active: bool
    is_superuser: bool
    force_password_reset: bool = False
    two_factor_required: bool = False
    created_at: Optional[datetime] = None
    team_count: int = 0

    model_config = ConfigDict(from_attributes=True)

class AdminUserListResponse(BaseModel):
    items: List[AdminUser]
    total: int
    page: int
    size: int
class AdminTeamOwner(BaseModel):
    id: str
    full_name: str
    email: str

    model_config = ConfigDict(from_attributes=True)


class AdminTeamListItem(BaseModel):
    id: str
    name: str
    owner: AdminTeamOwner
    member_count: int
    task_count: int
    created_at: datetime
    status: str
    role: Optional[str] = None
    deleted_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AdminTeamListResponse(BaseModel):
    items: List[AdminTeamListItem]
    total: int
    page: int
    size: int


class AdminTeamMemberInfo(BaseModel):
    id: str
    user_id: str
    full_name: str
    email: str
    role: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminTeamColumnStat(BaseModel):
    id: str
    title: str
    task_count: int

    model_config = ConfigDict(from_attributes=True)


class AdminTeamDetailResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    industry: Optional[str]
    owner: AdminTeamOwner
    member_count: int
    task_count: int
    created_at: datetime
    updated_at: Optional[datetime]
    recent_activity_count: int
    status: str
    members: List[AdminTeamMemberInfo]
    columns_stats: List[AdminTeamColumnStat]
    activity_distribution: List[dict] = []

    model_config = ConfigDict(from_attributes=True)

class AdminTeamFreezeUpdate(BaseModel):
    is_frozen: bool

class AdminLogItem(BaseModel):
    id: str
    team_id: str
    user_id: Optional[str]
    action: str
    entity_type: Optional[str]
    entity_id: Optional[str]
    metadata_: Optional[dict] = None
    created_at: datetime
    
    # These fields will be loaded/joined
    user_email: Optional[str] = None
    team_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class AdminLogListResponse(BaseModel):
    items: List[AdminLogItem]
    total: int
    page: int
    size: int

class AdminUserUpdate(BaseModel):
    email: Optional[str] = None
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    is_superuser: Optional[bool] = None
    two_factor_required: Optional[bool] = None
    force_password_reset: Optional[bool] = None

class BulkActionRequest(BaseModel):
    user_ids: List[str]
    action: str
    role: Optional[str] = None

class AdminUserBadge(BaseModel):
    id: str
    badge_type: str
    points: int
    awarded_at: datetime
    team_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class AdminUserDetailResponse(BaseModel):
    user: AdminUser
    teams: List[AdminTeamListItem]
    activities: List[AdminLogItem]
    created_tasks_count: int = 0
    last_login_at: Optional[datetime] = None
    total_points: int = 0
    total_badges: int = 0
    badges: List[AdminUserBadge] = []

class AdminAuditLogItem(BaseModel):
    id: str
    admin_user_id: str
    action: str
    target_type: str
    target_id: str
    detail: Optional[dict] = None
    created_at: datetime
    
    admin_email: Optional[str] = None
    target_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class AdminAuditLogListResponse(BaseModel):
    items: List[AdminAuditLogItem]
    total: int
    page: int
    size: int

class AdminSettingsUpdate(BaseModel):
    registration_enabled: Optional[bool] = None
    max_teams_per_user: Optional[int] = None
    ai_features_enabled: Optional[bool] = None
    announcement_message: Optional[str] = None
    site_name: Optional[str] = None
    maintenance_mode: Optional[bool] = None
    require_email_verification: Optional[bool] = None
    session_timeout_minutes: Optional[int] = None
    max_login_attempts: Optional[int] = None
    default_ai_model: Optional[str] = None
    system_email_sender: Optional[str] = None
    default_theme: Optional[str] = None

class AdminSettingsResponse(BaseModel):
    registration_enabled: bool
    max_teams_per_user: int
    ai_features_enabled: bool
    announcement_message: Optional[str] = None
    site_name: str
    maintenance_mode: bool
    require_email_verification: bool
    session_timeout_minutes: int
    max_login_attempts: int
    default_ai_model: str
    system_email_sender: str
    default_theme: str
    team_member_limit: int = 25


class AdminIpRiskItem(BaseModel):
    ip_address: str
    failed_attempts_24h: int
    blocked_attempts_24h: int
    successful_logins_24h: int
    unique_emails_24h: int
    risk_score: int


class AdminIpRiskResponse(BaseModel):
    generated_at: datetime
    items: List[AdminIpRiskItem]


class AdminSessionRevokeRequest(BaseModel):
    user_id: Optional[str] = None


class AdminTeamLicenseItem(BaseModel):
    team_id: str
    team_name: str
    owner_email: Optional[str] = None
    member_count: int
    member_limit: int
    member_fill_ratio: float
    modules: List[str]
    active_module_count: int
    task_count: int


class AdminTeamLicenseResponse(BaseModel):
    generated_at: datetime
    items: List[AdminTeamLicenseItem]


class AdminAnnouncementCreate(BaseModel):
    title: str
    message: str
    scheduled_for: datetime
    target_type: str  # all | team
    target_team_id: Optional[str] = None


class AdminAnnouncementItem(BaseModel):
    id: str
    title: str
    message: str
    target_type: str
    target_team_id: Optional[str] = None
    scheduled_for: datetime
    status: str
    created_by_admin_id: str
    sent_at: Optional[datetime] = None
    created_at: datetime


class AdminAnnouncementListResponse(BaseModel):
    items: List[AdminAnnouncementItem]


class CrisisModeRequest(BaseModel):
    banner_message: str = "Kriz Modu aktif: guvenlik ve kayit kisitlari devrede."
    force_2fa_for_all_users: bool = True


class CrisisModeResponse(BaseModel):
    message: str
    registration_enabled: bool
    forced_2fa_users: int
    announcement_message: Optional[str] = None


class LicenseCapacityForecastItem(BaseModel):
    team_id: str
    team_name: str
    member_count: int
    member_limit: int
    fill_ratio: float
    avg_daily_growth_30d: float
    estimated_days_to_limit: Optional[int] = None


class LicenseCapacityForecastResponse(BaseModel):
    generated_at: datetime
    items: List[LicenseCapacityForecastItem]


class AnnouncementSimulationRequest(BaseModel):
    target_type: str  # all | team
    target_team_id: Optional[str] = None


class AnnouncementSimulationResponse(BaseModel):
    estimated_reach_users: int
    estimated_reach_teams: int
    target_type: str
    target_team_id: Optional[str] = None


class AdminScorecardResponse(BaseModel):
    week_start: datetime
    week_end: datetime
    resolved_security_events_week: int
    mitigated_high_risk_events_week: int
    completed_bulk_actions_week: int


class AdminTableViewPreset(BaseModel):
    id: str
    name: str
    hidden_columns: List[str] = []
    sticky_first_column: bool = True


class AdminDashboardTablePreferences(BaseModel):
    hidden_columns: List[str] = []
    sticky_first_column: bool = True
    saved_views: List[AdminTableViewPreset] = []
    active_view_id: Optional[str] = None


class AdminPreferencesResponse(BaseModel):
    dashboard_table: AdminDashboardTablePreferences


class AdminPreferencesUpdate(BaseModel):
    dashboard_table: AdminDashboardTablePreferences


class AdminRiskHeatmapDayRow(BaseModel):
    day_key: str
    day_label: str
    hourly_scores: List[int]
    hourly_events: List[int]


class AdminRiskTimelinePoint(BaseModel):
    hour_label: str
    risk_score: int
    event_count: int


class AdminRiskHeatmapResponse(BaseModel):
    generated_at: datetime
    days: List[AdminRiskHeatmapDayRow]
    timeline: List[AdminRiskTimelinePoint]


class AdminHealthDependency(BaseModel):
    status: str
    latency_ms: Optional[float] = None
    detail: Optional[str] = None


class AdminHealthCacheStatus(BaseModel):
    admin_stats_cached: bool
    system_settings_cached: bool


class AdminHealthResponse(BaseModel):
    generated_at: datetime
    api_uptime_seconds: int
    database: AdminHealthDependency
    redis: AdminHealthDependency
    cache: AdminHealthCacheStatus
    active_ws_connections: int


class AdminSecurityOverviewResponse(BaseModel):
    generated_at: datetime
    failed_logins_24h: int
    blocked_logins_24h: int
    successful_logins_24h: int
    unresolved_events: int
    high_severity_open_events: int
    suspended_users: int
    frozen_teams: int


class AdminSecurityEventItem(BaseModel):
    id: str
    event_type: str
    severity: str
    status: str
    email: Optional[str] = None
    user_id: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    reason: Optional[str] = None
    metadata_: Optional[Dict[str, Any]] = None
    resolved_at: Optional[datetime] = None
    resolved_by_admin_id: Optional[str] = None
    occurred_at: datetime
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminSecurityEventListResponse(BaseModel):
    items: List[AdminSecurityEventItem]
    total: int
    page: int
    size: int


class AdminSettingsRollbackRequest(BaseModel):
    audit_log_id: str
