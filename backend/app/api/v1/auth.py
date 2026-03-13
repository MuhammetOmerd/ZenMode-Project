"""
Authentication Routes - In-Memory Mode
"""
import uuid
from datetime import timedelta
from typing import Annotated, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel

router = APIRouter()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# ------------------------------------------------------------------
# In-memory user store
# ------------------------------------------------------------------
MOCK_USERS: Dict[str, Dict[str, Any]] = {
    "admin@example.com": {
        "id": "user-admin-001",
        "email": "admin@example.com",
        "full_name": "Admin User",
        "password": "password123",  # plain text for mock purposes
        "is_admin": True,
    },
    "user@example.com": {
        "id": "user-001",
        "email": "user@example.com",
        "full_name": "Test User",
        "password": "password123",
        "is_admin": False,
    },
}

# Token store: token -> user_email
ACTIVE_TOKENS: Dict[str, str] = {}


# ------------------------------------------------------------------
# Pydantic schemas (inline so no import chain)
# ------------------------------------------------------------------
class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    is_admin: bool = False

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class UserCreate(BaseModel):
    email: str
    full_name: str
    password: str


# ------------------------------------------------------------------
# Helper
# ------------------------------------------------------------------
def get_current_user(token: Annotated[str | None, Depends(oauth2_scheme)] = None):
    """Return the current mock user from Bearer token."""
    if token and token in ACTIVE_TOKENS:
        email = ACTIVE_TOKENS[token]
        user_data = MOCK_USERS.get(email)
        if user_data:
            return user_data
    # Also accept temp_token_<user_id> pattern used by AppContext
    if token and token.startswith("temp_token_"):
        return MOCK_USERS.get("admin@example.com")
    return None


# ------------------------------------------------------------------
# Endpoints
# ------------------------------------------------------------------
@router.post("/register", response_model=UserResponse, status_code=201)
def register(user_data: UserCreate):
    """Register a new user."""
    if user_data.email in MOCK_USERS:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_id = f"user-{str(uuid.uuid4())[:8]}"
    MOCK_USERS[user_data.email] = {
        "id": new_id,
        "email": user_data.email,
        "full_name": user_data.full_name,
        "password": user_data.password,
        "is_admin": False,
    }
    return UserResponse(**{k: v for k, v in MOCK_USERS[user_data.email].items() if k != "password"})


@router.post("/login", response_model=Token)
def login(form_data: Annotated[OAuth2PasswordRequestForm, Depends()]):
    """Login and get access token."""
    user = MOCK_USERS.get(form_data.username)
    if not user or user["password"] != form_data.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = f"mock_token_{uuid.uuid4()}"
    ACTIVE_TOKENS[token] = user["email"]
    user_resp = UserResponse(**{k: v for k, v in user.items() if k != "password"})
    return Token(access_token=token, user=user_resp)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: dict = Depends(get_current_user)):
    """Get current user info."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return UserResponse(**{k: v for k, v in current_user.items() if k != "password"})
