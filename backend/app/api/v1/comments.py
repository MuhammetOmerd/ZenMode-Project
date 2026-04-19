"""Comments API — task comments.
Auto-discovery prefix: /comments
Routes become: /api/comments/{task_id}, /api/comments/{task_id}/{comment_id}
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.comment import Comment

router = APIRouter()


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=5000)


class CommentUpdate(BaseModel):
    content: str = Field(..., min_length=1, max_length=5000)


def _comment_out(comment: Comment, user_name: str | None = None, user_email: str | None = None) -> dict:
    return {
        "id": comment.id,
        "task_id": comment.task_id,
        "user_id": comment.user_id,
        "user_name": user_name or "Bilinmeyen Kullanıcı",
        "user_email": user_email,
        "content": comment.content,
        "created_at": comment.created_at.isoformat() if comment.created_at else None,
        "updated_at": comment.updated_at.isoformat() if comment.updated_at else None,
    }


@router.get("/{task_id}")
async def list_comments(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Comment, User.full_name, User.email)
        .outerjoin(User, Comment.user_id == User.id)
        .where(Comment.task_id == task_id)
        .order_by(Comment.created_at.asc())
    )
    rows = result.all()
    return [_comment_out(c, name, email) for c, name, email in rows]


@router.post("/{task_id}")
async def create_comment(
    task_id: str,
    body: CommentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    comment = Comment(
        task_id=task_id,
        user_id=current_user.id,
        content=body.content.strip(),
    )
    db.add(comment)
    await db.commit()
    await db.refresh(comment)
    return _comment_out(comment, current_user.full_name, current_user.email)


@router.put("/{task_id}/{comment_id}")
async def update_comment(
    task_id: str,
    comment_id: str,
    body: CommentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Comment).where(Comment.id == comment_id, Comment.task_id == task_id)
    )
    comment = result.scalar_one_or_none()
    if not comment:
        raise HTTPException(status_code=404, detail="Yorum bulunamadı")
    if comment.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Bu yorumu düzenleyemezsiniz")
    comment.content = body.content.strip()
    await db.commit()
    await db.refresh(comment)
    return _comment_out(comment, current_user.full_name, current_user.email)


@router.delete("/{task_id}/{comment_id}")
async def delete_comment(
    task_id: str,
    comment_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Comment).where(Comment.id == comment_id, Comment.task_id == task_id)
    )
    comment = result.scalar_one_or_none()
    if not comment:
        raise HTTPException(status_code=404, detail="Yorum bulunamadı")
    if comment.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Bu yorumu silemezsiniz")
    await db.delete(comment)
    await db.commit()
    return {"ok": True}
