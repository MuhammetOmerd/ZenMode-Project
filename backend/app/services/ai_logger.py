# backend/app/services/ai_logger.py
import time
from typing import Any, Dict, Optional
from datetime import datetime
from sqlalchemy import insert
from app.core.database import async_session_maker
from app.models.ai_agent_log import AiAgentLog

async def log_ai_interaction(
    session_id: str,
    agent_name: str,
    input_data: Dict[str, Any],
    team_id: Optional[str] = None,
    user_id: Optional[str] = None,
    output_data: Optional[Dict[str, Any]] = None,
    raw_response: Optional[str] = None,
    latency_ms: Optional[int] = None,
    status: str = "success",
    error_message: Optional[str] = None,
    model_name: Optional[str] = "gpt-4o-mini",
    is_fallback: bool = False
):
    """
    Asynchronously logs an AI agent interaction to the database.
    """
    try:
        async with async_session_maker() as db:
            log_entry = {
                "session_id": session_id,
                "team_id": team_id,
                "user_id": user_id,
                "agent_name": agent_name,
                "input_data": input_data,
                "output_data": output_data,
                "raw_response": raw_response,
                "latency_ms": latency_ms,
                "status": status,
                "error_message": error_message,
                "model_name": model_name,
                "is_fallback": is_fallback,
                "created_at": datetime.utcnow()
            }
            
            stmt = insert(AiAgentLog).values(**log_entry)
            await db.execute(stmt)
            await db.commit()
            
            # Also log to console for visibility
            print(f" [AI LOG] Agent: {agent_name} | Session: {session_id} | Status: {status} | Latency: {latency_ms}ms")
            if error_message:
                print(f" [AI ERROR] {error_message}")
                
    except Exception as e:
        # Fallback to console print if DB fails to avoid breaking the workflow
        print(f" [CRITICAL] Failed to log AI interaction to DB: {str(e)}")
