"""
Users API — migrated from teamai-server/routes/users.js
"""
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.data.data_store import get_table, get_next_id, save_data, find_index

router = APIRouter()


# ── Pydantic models ──────────────────────────────────────────────

class UserCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    avatar_url: Optional[str] = None
    role: Optional[str] = Field(None, max_length=100)
    workload: Optional[int] = Field(0, ge=0, le=100)
    workload_status: Optional[str] = None
    workload_color: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    avatar_url: Optional[str] = None
    role: Optional[str] = None
    workload: Optional[int] = Field(None, ge=0, le=100)
    workload_status: Optional[str] = None
    workload_color: Optional[str] = None


# ── Routes ───────────────────────────────────────────────────────

@router.get("/")
async def list_users():
    return get_table("users")


@router.get("/{user_id}")
async def get_user(user_id: str):
    users = get_table("users")
    idx = find_index(users, user_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    return users[idx]


@router.post("/", status_code=201)
async def create_user(body: UserCreate):
    users = get_table("users")
    new_user = {
        "id": get_next_id("users"),
        "name": body.name,
        "avatar_url": body.avatar_url,
        "role": body.role,
        "workload": body.workload or 0,
        "workload_status": body.workload_status,
        "workload_color": body.workload_color,
    }
    users.append(new_user)
    save_data()
    return new_user


@router.put("/{user_id}")
async def update_user(user_id: str, body: UserUpdate):
    users = get_table("users")
    idx = find_index(users, user_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")

    updates = body.model_dump(exclude_unset=True)
    users[idx] = {**users[idx], **updates}
    save_data()
    return users[idx]


@router.delete("/{user_id}")
async def delete_user(user_id: str):
    users = get_table("users")
    idx = find_index(users, user_id)
    if idx == -1:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı.")
    users.pop(idx)
    save_data()
    return {"success": True, "message": "Kullanıcı silindi."}
