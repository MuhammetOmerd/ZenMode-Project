"""
Authentication Routes
"""
from datetime import datetime, timedelta
from typing import Annotated
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, status, BackgroundTasks
from pydantic import BaseModel
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis_utils import invalidate_admin_stats_cache
from app.core.security import verify_password, get_password_hash, create_access_token, decode_access_token
from app.core.middleware import register_user_name
from app.core.limiter import limiter
from app.config import settings
from app.models.security_event import SecurityEvent
from app.models.user import User
from app.schemas.user import UserCreate, UserResponse, Token, UserUpdate, UserPasswordUpdate

class WsTicketOut(BaseModel):
    ticket: str


# Lazy import — only needed for the ws-ticket endpoint
def _get_redis():
    import redis.asyncio as aioredis
    return aioredis.from_url(settings.REDIS_URL, encoding="utf-8", decode_responses=True)

router = APIRouter()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def _extract_client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


async def _record_security_event(
    db: AsyncSession,
    *,
    request: Request,
    event_type: str,
    severity: str,
    status_value: str,
    email: str | None = None,
    user_id: str | None = None,
    reason: str | None = None,
    metadata: dict | None = None,
) -> None:
    db.add(
        SecurityEvent(
            event_type=event_type,
            severity=severity,
            status=status_value,
            email=email,
            user_id=user_id,
            ip_address=_extract_client_ip(request),
            user_agent=request.headers.get("user-agent"),
            reason=reason,
            metadata_=metadata or {},
            occurred_at=datetime.utcnow(),
        )
    )
    try:
        await db.commit()
    except Exception:
        await db.rollback()


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: AsyncSession = Depends(get_db)
) -> User:
    """Get current authenticated user from JWT token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception
    
    user_id: str = payload.get("sub")
    if user_id is None:
        raise credentials_exception
    
    result = await db.execute(select(User).where(User.id == str(user_id)))
    user = result.scalar_one_or_none()
    
    if user is None:
        raise credentials_exception

    # Kullanıcı adını log middleware cache'ine kaydet
    register_user_name(str(user.id), user.full_name or user.email)

    return user


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def register(
    request: Request,
    user_data: UserCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    """Register a new user."""
    # Check if email exists
    result = await db.execute(select(User).where(User.email == user_data.email))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create user
    user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_password=get_password_hash(user_data.password)
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    invalidate_admin_stats_cache(background_tasks)
    
    return user


@router.post("/login", response_model=Token)
@limiter.limit("5/minute")
async def login(
    request: Request,
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: AsyncSession = Depends(get_db)
):
    """Login and get access token."""
    # Find user
    result = await db.execute(select(User).where(User.email == form_data.username))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(form_data.password, user.hashed_password):
        await _record_security_event(
            db,
            request=request,
            event_type="LOGIN_FAILED_INVALID_CREDENTIALS",
            severity="high",
            status_value="open",
            email=form_data.username,
            reason="Incorrect email or password",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    if not user.is_active:
        await _record_security_event(
            db,
            request=request,
            event_type="LOGIN_BLOCKED_SUSPENDED",
            severity="critical",
            status_value="open",
            email=user.email,
            user_id=str(user.id),
            reason="Suspended account login attempt",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Hesabınız askıya alınmıştır",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Kullanıcı adını hemen cache'e al
    register_user_name(str(user.id), user.full_name or user.email)

    # Create token — ensure user.id is serialised as a plain string
    access_token = create_access_token(
        data={"sub": str(user.id), "is_superuser": user.is_superuser},
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    # Update last login + store successful login security event.
    user.last_login_at = datetime.utcnow()
    db.add(user)
    db.add(
        SecurityEvent(
            event_type="LOGIN_SUCCESS",
            severity="low",
            status="closed",
            email=user.email,
            user_id=str(user.id),
            ip_address=_extract_client_ip(request),
            user_agent=request.headers.get("user-agent"),
            reason="Login successful",
            metadata_={"is_superuser": user.is_superuser},
            occurred_at=datetime.utcnow(),
        )
    )
    await db.commit()

    return Token(access_token=access_token)


@router.get("/me", response_model=UserResponse)
async def get_me(
    current_user: Annotated[User, Depends(get_current_user)]
):
    """Get current user info."""
    return current_user


@router.put("/me/profile", response_model=UserResponse)
async def update_profile(
    user_data: UserUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Update current user profile info."""
    if user_data.full_name is not None:
        current_user.full_name = user_data.full_name
    
    if user_data.preferences is not None:
        current_user.preferences = user_data.preferences

    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)

    return current_user


@router.put("/me/password")
async def update_password(
    password_data: UserPasswordUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
):
    """Update user password."""
    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect current password"
        )
    
    current_user.hashed_password = get_password_hash(password_data.new_password)
    db.add(current_user)
    await db.commit()

    return {"message": "Password updated successfully"}


@router.post("/ws-ticket", response_model=WsTicketOut)
async def issue_ws_ticket(
    current_user: Annotated[User, Depends(get_current_user)],
):
    """Issue a short-lived opaque ticket for WebSocket authentication.

    The client exchanges this ticket for a WS connection within 30 seconds.
    This avoids putting the long-lived JWT in the ws:// URL where it would
    appear in server logs, browser history, and referrer headers.

    Flow:
        1. Client calls POST /api/auth/ws-ticket (authenticated with Bearer JWT)
        2. Server stores ticket → user_id mapping in Redis (TTL 30 s)
        3. Client connects: ws://backend/api/ws/{team_id}?ticket=<ticket>
        4. WS endpoint redeems ticket (single-use), deletes it from Redis
    """
    ticket = secrets.token_urlsafe(32)
    redis = _get_redis()
    try:
        await redis.set(f"ws_ticket:{ticket}", current_user.id, ex=30)
    finally:
        await redis.aclose()
    return {"ticket": ticket}
