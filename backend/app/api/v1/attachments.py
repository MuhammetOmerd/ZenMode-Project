"""Attachments API — task file uploads.
Auto-discovery prefix: /attachments
Routes become: /api/attachments/{task_id}, /api/attachments/{attachment_id}/download
"""
import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File

_logger = logging.getLogger(__name__)
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.attachment import Attachment

router = APIRouter()

UPLOAD_DIR = Path("/tmp/zenteam-uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def _attachment_out(attachment: Attachment, user_name: str | None = None) -> dict:
    return {
        "id": attachment.id,
        "task_id": attachment.task_id,
        "user_id": attachment.user_id,
        "user_name": user_name or "Bilinmeyen Kullanıcı",
        "filename": attachment.filename,
        "file_size": attachment.file_size,
        "content_type": attachment.content_type,
        "download_url": f"/api/attachments/{attachment.id}/download",
        "created_at": attachment.created_at.isoformat() if attachment.created_at else None,
    }


@router.get("/{task_id}")
async def list_attachments(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Attachment, User.full_name)
        .outerjoin(User, Attachment.user_id == User.id)
        .where(Attachment.task_id == task_id)
        .order_by(Attachment.created_at.desc())
    )
    rows = result.all()
    return [_attachment_out(a, name) for a, name in rows]


@router.post("/{task_id}")
async def upload_attachment(
    task_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Dosya boyutu 10 MB'ı geçemez")

    ext = Path(file.filename or "file").suffix
    stored_name = f"{uuid.uuid4()}{ext}"
    file_path = UPLOAD_DIR / stored_name
    file_path.write_bytes(content)

    attachment = Attachment(
        task_id=task_id,
        user_id=current_user.id,
        filename=file.filename or stored_name,
        file_size=len(content),
        content_type=file.content_type,
        file_path=str(file_path),
    )
    db.add(attachment)
    await db.commit()
    await db.refresh(attachment)
    return _attachment_out(attachment, current_user.full_name)


@router.get("/{attachment_id}/download")
async def download_attachment(
    attachment_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Attachment).where(Attachment.id == attachment_id))
    attachment = result.scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Ek bulunamadı")
    if not attachment.file_path or not Path(attachment.file_path).exists():
        raise HTTPException(status_code=404, detail="Dosya bulunamadı")
    return FileResponse(
        path=attachment.file_path,
        filename=attachment.filename,
        media_type=attachment.content_type or "application/octet-stream",
    )


@router.delete("/{task_id}/{attachment_id}")
async def delete_attachment(
    task_id: str,
    attachment_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Attachment).where(Attachment.id == attachment_id, Attachment.task_id == task_id)
    )
    attachment = result.scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Ek bulunamadı")
    if attachment.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Bu eki silemezsiniz")

    if attachment.file_path:
        try:
            Path(attachment.file_path).unlink(missing_ok=True)
        except OSError as exc:
            # Non-fatal — DB record is still removed; log so ops can clean orphaned files
            _logger.warning("Could not delete attachment file %s: %s", attachment.file_path, exc)

    await db.delete(attachment)
    await db.commit()
    return {"ok": True}
