from typing import List, Dict, Any
from sqlalchemy import select
from app.models.task import Task
from app.ai_agents.core.state import AiTaskState
from app.core.database import async_session_maker

async def fetch_context_node(state: AiTaskState) -> dict:
    """
    Node that fetches the last 50 tasks for the given team_id to provide context to the LLM.
    If state['use_context'] is False, it returns empty context.
    """
    if not state.get("use_context", True):
        return {"context_tasks": []}
        
    team_id = state.get("team_id")
    if not team_id:
        return {"context_tasks": []}

    async with async_session_maker() as db:
        query = select(Task).where(Task.team_id == team_id).order_by(Task.created_at.desc()).limit(50)
        result = await db.execute(query)
        tasks = result.scalars().all()
        
    context_data = []
    for t in tasks:
        context_data.append({
            "title": t.title,
            "description": t.description or "",
            "priority": t.priority.value if hasattr(t.priority, "value") else (t.priority or "medium"),
            "status_or_column": t.column_id
        })
        
    return {"context_tasks": context_data}
