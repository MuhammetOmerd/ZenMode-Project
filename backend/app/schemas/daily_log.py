from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime
import uuid

class DailyLogBase(BaseModel):
    title: str = Field(..., max_length=255)
    project: Optional[str] = Field(None, max_length=100)
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duration_ms: int = Field(default=0)
    status: str = Field(default="pending", max_length=50) # 'completed', 'in-progress', 'pending'
    log_type: str = Field(default="work", max_length=50)  # 'work', 'meeting', 'break' (type in frontend)
    date: date

class DailyLogCreate(DailyLogBase):
    pass

class DailyLogUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    project: Optional[str] = Field(None, max_length=100)
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duration_ms: Optional[int] = None
    status: Optional[str] = Field(None, max_length=50)
    log_type: Optional[str] = Field(None, max_length=50)
    date: Optional[date] = None

class DailyLogResponse(DailyLogBase):
    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
