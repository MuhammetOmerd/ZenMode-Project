"""
HTTP Middleware stack:

1. RequestIDMiddleware  — generates / propagates X-Request-ID on every request.
   Sets the request_id_var ContextVar so all log lines for a request share the
   same ID. Responds with the ID in the X-Request-ID header so the frontend can
   include it in bug reports.

2. HumanReadableLogMiddleware — logs every write operation in human-readable
   Turkish format and persists to the activity_logs DB table.
"""
import re
import asyncio
import time
import logging
from typing import Optional
from uuid import uuid4

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.core.security import decode_access_token
from app.core.logging import request_id_var

logger = logging.getLogger("zenteam.activity")

# Kullanıcı adı cache: user_id → görünen ad
_user_cache: dict[str, str] = {}


def register_user_name(user_id: str, name: str) -> None:
    """Kullanıcı adını cache'e kaydet (auth sırasında çağrılır)."""
    _user_cache[str(user_id)] = name


# ─────────────────────────────────────────────────────────────
# Endpoint → (Türkçe açıklama, action kodu, entity_type)
# (method, path_regex, label, action_code, entity_type)
# ─────────────────────────────────────────────────────────────
ROUTE_MAP: list[tuple[str, str, str, str, str]] = [
    # ── Kimlik doğrulama ──────────────────────────────────────
    ("POST",   r"^/api/auth/login$",            "🔐 Giriş yaptı",                "user_login",           "user"),
    ("POST",   r"^/api/auth/register$",         "📝 Kayıt oldu",                 "user_registered",      "user"),
    ("PUT",    r"^/api/auth/me/profile$",       "✏️  Profilini güncelledi",       "profile_updated",      "user"),
    ("PUT",    r"^/api/auth/me/password$",      "🔑 Şifresini değiştirdi",       "password_changed",     "user"),

    # ── Görevler ──────────────────────────────────────────────
    ("POST",   r"^/api/tasks$",                 "📋 Yeni görev oluşturdu",       "task_created",         "task"),
    ("PATCH",  r"^/api/tasks/[^/]+$",           "✏️  Görevi güncelledi",          "task_updated",         "task"),
    ("PUT",    r"^/api/tasks/[^/]+$",           "✏️  Görevi güncelledi",          "task_updated",         "task"),
    ("DELETE", r"^/api/tasks/[^/]+$",           "🗑️  Görevi sildi",               "task_deleted",         "task"),
    ("POST",   r"^/api/tasks/[^/]+/move$",      "➡️  Görevi taşıdı",              "task_moved",           "task"),
    ("POST",   r"^/api/tasks/[^/]+/assign$",    "👤 Görevi atadı",               "task_assigned",        "task"),

    # ── Sütunlar ──────────────────────────────────────────────
    ("POST",   r"^/api/columns$",               "📁 Yeni sütun oluşturdu",       "column_created",       "column"),
    ("PATCH",  r"^/api/columns/[^/]+$",         "✏️  Sütunu güncelledi",          "column_updated",       "column"),
    ("DELETE", r"^/api/columns/[^/]+$",         "🗑️  Sütunu sildi",               "column_deleted",       "column"),

    # ── Sprintler ─────────────────────────────────────────────
    ("POST",   r"^/api/sprints$",               "🚀 Yeni sprint oluşturdu",      "sprint_created",       "sprint"),
    ("PATCH",  r"^/api/sprints/[^/]+$",         "✏️  Sprint güncelledi",          "sprint_updated",       "sprint"),
    ("DELETE", r"^/api/sprints/[^/]+$",         "🗑️  Sprint sildi",               "sprint_deleted",       "sprint"),
    ("POST",   r"^/api/sprints/[^/]+/start$",   "▶️  Sprint başlattı",            "sprint_started",       "sprint"),
    ("POST",   r"^/api/sprints/[^/]+/complete$","✅ Sprint tamamladı",            "sprint_completed",     "sprint"),
    ("POST",   r"^/api/sprints/[^/]+/items$",   "➕ Sprint'e görev ekledi",       "sprint_item_added",    "sprint"),
    ("DELETE", r"^/api/sprints/[^/]+/items/.+", "➖ Sprint'ten görev çıkardı",    "sprint_item_removed",  "sprint"),
    ("POST",   r"^/api/sprints/[^/]+/estimate$","🤖 YZ ile puan tahmini yaptı",  "ai_estimation",        "sprint"),

    # ── Takımlar ──────────────────────────────────────────────
    ("POST",   r"^/api/teams$",                       "👥 Yeni takım oluşturdu",   "team_created",         "team"),
    ("PATCH",  r"^/api/teams/[^/]+$",                 "✏️  Takımı güncelledi",      "team_updated",         "team"),
    ("DELETE", r"^/api/teams/[^/]+$",                 "🗑️  Takımı sildi",           "team_deleted",         "team"),
    ("POST",   r"^/api/teams/[^/]+/members$",         "➕ Takıma üye ekledi",       "member_added",         "team"),
    ("DELETE", r"^/api/teams/[^/]+/members/[^/]+$",   "➖ Takımdan üye çıkardı",    "member_removed",       "team"),

    # ── Günlük loglar ─────────────────────────────────────────
    ("POST",   r"^/api/daily-logs$",            "📝 Günlük log ekledi",          "daily_log_created",    "log"),
    ("PATCH",  r"^/api/daily-logs/[^/]+$",      "✏️  Günlük log güncelledi",      "daily_log_updated",    "log"),
    ("DELETE", r"^/api/daily-logs/[^/]+$",      "🗑️  Günlük log sildi",           "daily_log_deleted",    "log"),

    # ── Raporlar ──────────────────────────────────────────────
    ("POST",   r"^/api/daily-reports$",         "📊 Günlük rapor oluşturdu",     "report_created",       "log"),
    ("DELETE", r"^/api/daily-reports/[^/]+$",   "🗑️  Rapor sildi",                "report_deleted",       "log"),

    # ── Ruh hali ──────────────────────────────────────────────
    ("POST",   r"^/api/mood$",                  "😊 Ruh halini kaydetti",        "mood_logged",          "mood"),

    # ── Zaman takibi ──────────────────────────────────────────
    ("POST",   r"^/api/time-tracking$",         "⏱️  Zaman kaydı başlattı",       "time_tracked",         "time"),
    ("PATCH",  r"^/api/time-tracking/[^/]+$",   "⏱️  Zaman kaydını güncelledi",   "time_updated",         "time"),
    ("DELETE", r"^/api/time-tracking/[^/]+$",   "⏱️  Zaman kaydını sildi",        "time_deleted",         "time"),

    # ── YZ ────────────────────────────────────────────────────
    ("POST",   r"^/api/ai/",                    "🤖 YZ analizi başlattı",        "ai_analysis",          "ai"),

    # ── Bildirimler ───────────────────────────────────────────
    ("PATCH",  r"^/api/notifications/.+/read$", "🔔 Bildirimi okundu işaretledi","notification_read",    "other"),
    ("DELETE", r"^/api/notifications/[^/]+$",   "🔔 Bildirimi sildi",            "notification_deleted", "other"),

    # ── Ödüller & Yetenek ─────────────────────────────────────
    ("POST",   r"^/api/rewards/",               "🏆 Ödül işlemi yaptı",          "badge_awarded",        "reward"),
    ("POST",   r"^/api/skill-tree/",            "🎯 Yetenek ağacı güncelledi",   "skill_updated",        "other"),

    # ── Arama ─────────────────────────────────────────────────
    ("GET",    r"^/api/search$",                "🔍 Arama yaptı",                "search",               "other"),

    # ── Dışa aktarma ──────────────────────────────────────────
    ("GET",    r"^/api/export/",                "📤 Dışa aktarma yaptı",         "export",               "other"),

    # ── Riskler ───────────────────────────────────────────────
    ("POST",   r"^/api/risks$",                 "⚠️  Risk kaydetti",              "risk_created",         "risk"),
    ("PATCH",  r"^/api/risks/[^/]+$",           "✏️  Riski güncelledi",           "risk_updated",         "risk"),
    ("DELETE", r"^/api/risks/[^/]+$",           "🗑️  Riski sildi",                "risk_deleted",         "risk"),
]

# Bu path'ler için loglama yapma
SKIP_PATTERNS = [
    r"^/health$",
    r"^/docs",
    r"^/redoc",
    r"^/openapi",
    r"^/api/ws/",
    r"^/favicon",
    r"^/_next/",
    r"^/api/activity",   # döngü önle
]

# GET için yalnızca bu path'leri logla
LOG_GET_PATTERNS = [
    r"^/api/search$",
    r"^/api/export/",
]


# ─────────────────────────────────────────────────────────────
# Yardımcı fonksiyonlar
# ─────────────────────────────────────────────────────────────

def _extract_user_id(request: Request) -> Optional[str]:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    try:
        payload = decode_access_token(auth.removeprefix("Bearer ").strip())
        return str(payload.get("sub", "")) if payload else None
    except Exception:
        return None


def _get_display_name(user_id: Optional[str]) -> str:
    if not user_id:
        return "Anonim"
    if user_id in _user_cache:
        return _user_cache[user_id]
    return f"Kullanıcı[{user_id[:8]}]"


def _match_route(method: str, path: str) -> Optional[tuple[str, str, str]]:
    """(label, action_code, entity_type) döndür ya da None."""
    clean = path.split("?")[0].rstrip("/") or "/"
    for route_method, pattern, label, action_code, entity_type in ROUTE_MAP:
        if route_method == method and re.search(pattern, clean):
            return label, action_code, entity_type
    return None


def _should_skip(path: str) -> bool:
    return any(re.search(p, path) for p in SKIP_PATTERNS)


def _should_log_get(path: str) -> bool:
    return any(re.search(p, path) for p in LOG_GET_PATTERNS)


def _extract_team_id(request: Request) -> Optional[str]:
    """team_id'yi query param ya da path'ten çıkar."""
    tid = request.query_params.get("team_id")
    if tid:
        return tid
    # path segment olarak /teams/{id} gibi
    m = re.search(r"/teams/([^/?]+)", request.url.path)
    return m.group(1) if m else None


async def _save_to_db(
    user_id: str,
    team_id: str,
    action_code: str,
    entity_type: str,
    path: str,
) -> None:
    """Aktiviteyi veritabanına kaydet (fire-and-forget)."""
    try:
        from app.core.database import async_session_maker
        from app.models.activity_log import ActivityLog
        async with async_session_maker() as session:
            log = ActivityLog(
                team_id=team_id,
                user_id=user_id,
                action=action_code,
                entity_type=entity_type,
                entity_id=None,
                metadata_={"path": path},
            )
            session.add(log)
            await session.commit()
    except Exception as exc:
        logger.debug("activity_log DB yazımı başarısız: %s", exc)


# ─────────────────────────────────────────────────────────────
# Middleware
# ─────────────────────────────────────────────────────────────

class HumanReadableLogMiddleware(BaseHTTPMiddleware):
    """
    Her HTTP isteğini 'Kullanıcı X şunu yaptı' formatında loglar.
    Başarılı write işlemlerini activity_logs tablosuna da kaydeder.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        path   = request.url.path
        method = request.method

        if _should_skip(path):
            return await call_next(request)

        is_write     = method in ("POST", "PUT", "PATCH", "DELETE")
        is_logged_get = method == "GET" and _should_log_get(path)

        if not is_write and not is_logged_get:
            response = await call_next(request)
            if response.status_code >= 400:
                user_id = _extract_user_id(request)
                _log_error(method, path, response.status_code, _get_display_name(user_id))
            return response

        t0      = time.perf_counter()
        user_id = _extract_user_id(request)
        user    = _get_display_name(user_id)

        response = await call_next(request)

        ms     = (time.perf_counter() - t0) * 1000
        status = response.status_code
        match  = _match_route(method, path)

        if status >= 500:
            _log_error(method, path, status, user, ms)
        elif status >= 400:
            _log_warn(method, path, status, user, ms)
        elif match:
            label, action_code, entity_type = match
            logger.info("%-42s │  %-28s │  %d  │  %.0fms", label, user, status, ms)

            # Başarılı write → DB'ye kaydet (fire-and-forget)
            if is_write and user_id:
                team_id = _extract_team_id(request)
                if team_id:
                    asyncio.create_task(
                        _save_to_db(user_id, team_id, action_code, entity_type, path)
                    )
        else:
            logger.info("📡 %-7s %-33s │  %-28s │  %d  │  %.0fms",
                        method, path, user, status, ms)

        return response


def _log_error(method: str, path: str, status: int, user: str, ms: float = 0.0) -> None:
    logger.error("❌ %-7s %-33s │  %-28s │  %d  │  %.0fms", method, path, user, status, ms)


def _log_warn(method: str, path: str, status: int, user: str, ms: float = 0.0) -> None:
    logger.warning("⚠️  %-7s %-33s │  %-28s │  %d  │  %.0fms", method, path, user, status, ms)


# ─────────────────────────────────────────────────────────────
# Request ID Middleware
# ─────────────────────────────────────────────────────────────

class RequestIDMiddleware(BaseHTTPMiddleware):
    """
    Attaches a unique X-Request-ID to every request/response pair.

    - If the incoming request already carries X-Request-ID (e.g. set by a
      frontend tracing library or API gateway), that value is reused.
    - Otherwise a new UUID4 is generated.
    - The ID is stored in the request_id_var ContextVar so it is visible to
      all log lines emitted during that request (see JSONFormatter in logging.py).
    - The ID is echoed back in the response X-Request-ID header so the client
      can include it in bug reports / support tickets.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        req_id = request.headers.get("X-Request-ID") or str(uuid4())
        token = request_id_var.set(req_id)
        try:
            response = await call_next(request)
        finally:
            request_id_var.reset(token)
        response.headers["X-Request-ID"] = req_id
        return response
