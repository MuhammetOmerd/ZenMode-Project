# backend/app/models/ai_agent_log.py
from sqlalchemy import String, ForeignKey, JSON, Text, Integer, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from typing import Optional

from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class AiAgentLog(Base, UUIDMixin, TimestampMixin):
    """Logs for AI Agent interactions and performance tracing."""
    
    __tablename__ = "ai_agent_logs"

    session_id: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=True)
    team_id: Mapped[str] = mapped_column(ForeignKey("teams.id"), nullable=True)
    
    agent_name: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g., 'question_agent', 'task_builder'
    
    input_data: Mapped[dict] = mapped_column(JSON, nullable=True)  # The state or prompt sent to LLM
    output_data: Mapped[dict] = mapped_column(JSON, nullable=True) # The structured output or messages
    
    raw_response: Mapped[str] = mapped_column(Text, nullable=True)  # Raw LLM string if available
    
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=True)
    
    status: Mapped[str] = mapped_column(String(20), default="success") # success, error
    error_message: Mapped[str] = mapped_column(Text, nullable=True)
    
    # Traceability
    model_name: Mapped[str] = mapped_column(String(50), nullable=True)
    is_fallback: Mapped[bool] = mapped_column(Boolean, default=False)
