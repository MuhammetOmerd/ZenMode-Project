"""
Public system routes.
"""
import json
import redis.asyncio as redis
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis import get_redis
from app.models.system_settings import SystemSettings
from app.schemas.admin import AdminSettingsResponse

router = APIRouter()

@router.get("/settings", response_model=AdminSettingsResponse)
async def public_get_settings(
    db: AsyncSession = Depends(get_db),
    redis_client: redis.Redis = Depends(get_redis)
):
    """Get public system settings (cached)."""
    cache_key = "system:settings"
    try:
        cached_data = await redis_client.get(cache_key)
        if cached_data:
            return json.loads(cached_data)
    except Exception as e:
        print(f"Redis cache error: {e}")

    result = await db.execute(select(SystemSettings).where(SystemSettings.key == "global_settings"))
    settings_obj = result.scalar_one_or_none()
    
    current_values = {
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
        "default_theme": "dark"
    }
    
    if settings_obj and settings_obj.value:
        current_values.update(settings_obj.value)
        
    try:
        await redis_client.set(cache_key, json.dumps(current_values))
    except Exception as e:
        print(f"Redis cache save error: {e}")
        
    return AdminSettingsResponse(**current_values)
