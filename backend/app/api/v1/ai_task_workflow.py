import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.v1.auth import get_current_user
from app.models.user import User
from app.models.task import Task, TaskPriority
from app.services.event_publisher import publish_event
from app.api.v1.tasks import _task_out

from pydantic import BaseModel
from app.ai_agents.core.state import AiTaskState, save_state, load_state
from app.ai_agents.core.workflow import run_ai_workflow_step

router = APIRouter()

class InitRequest(BaseModel):
    team_id: str
    initial_prompt: str
    use_context: bool = True

class AnswerRequest(BaseModel):
    answer: str

@router.post("/init")
async def init_ai_workflow(
    body: InitRequest,
    current_user: User = Depends(get_current_user)
):
    session_id = str(uuid.uuid4())
    
    # Initialize basic state
    state: AiTaskState = {
        "session_id": session_id,
        "team_id": body.team_id,
        "user_id": current_user.id,
        "initial_prompt": body.initial_prompt,
        "use_context": body.use_context,
        "context_tasks": [],
        "messages": [{"role": "user", "content": body.initial_prompt}],
        "draft_tasks": [],
        "is_done": False
    }
    
    # Run first step traversing context and potentially question or task compilation
    try:
        new_state = await run_ai_workflow_step(state)
        await save_state(session_id, new_state)
    except ValueError as e:
        if "OpenAI API key" in str(e):
            raise HTTPException(status_code=400, detail="OpenAI API Anahtarı eksik veya geçersiz. Lütfen sunucu ayarlarını (.env) yapılandırın.")
        raise
    except Exception as e:
        if "api_key" in str(e).lower() or "openai" in str(e).lower():
            raise HTTPException(status_code=400, detail="OpenAI servisine bağlanılamadı. API anahtarınızı kontrol edin.")
        raise
    
    return {
        "session_id": session_id,
        "messages": new_state.get("messages", []),
        "draft_tasks": new_state.get("draft_tasks", []),
        "is_done": new_state.get("is_done", False)
    }

@router.post("/{session_id}/answer")
async def answer_ai_workflow(
    session_id: str,
    body: AnswerRequest,
    current_user: User = Depends(get_current_user)
):
    state = await load_state(session_id)
    if not state:
        raise HTTPException(status_code=404, detail="Session expired or not found")
        
    if state["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")

    # Add user answer to messages
    state["messages"].append({"role": "user", "content": body.answer})
    
    # Run the graph again
    try:
        new_state = await run_ai_workflow_step(state)
        await save_state(session_id, new_state)
    except ValueError as e:
        if "OpenAI API key" in str(e):
            raise HTTPException(status_code=400, detail="OpenAI API Anahtarı eksik veya geçersiz. Lütfen sunucu ayarlarını (.env) yapılandırın.")
        raise
    except Exception as e:
        if "api_key" in str(e).lower() or "openai" in str(e).lower():
            raise HTTPException(status_code=400, detail="OpenAI servisine bağlanılamadı. API anahtarınızı kontrol edin.")
        raise
    
    return {
        "session_id": session_id,
        "messages": new_state.get("messages", []),
        "draft_tasks": new_state.get("draft_tasks", []),
        "is_done": new_state.get("is_done", False)
    }

@router.post("/{session_id}/commit")
async def commit_ai_workflow(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    state = await load_state(session_id)
    if not state:
        raise HTTPException(status_code=404, detail="Session expired or not found")
        
    if state["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
        
    draft_tasks = state.get("draft_tasks", [])
    if not draft_tasks:
        raise HTTPException(status_code=400, detail="No draft tasks available to commit")
        
    team_id = state["team_id"]
    
    created_tasks = []
    for draft in draft_tasks:
        # Resolve priority enum
        try:
            priority_val = TaskPriority(draft.get("priority", "medium").lower())
        except ValueError:
            priority_val = TaskPriority.MEDIUM
            
        task = Task(
            team_id=team_id,
            created_by_id=current_user.id,
            title=draft.get("title", "AI Task"),
            description=draft.get("description", ""),
            points=draft.get("points", 0),
            tags=draft.get("tags", []),
            priority=priority_val,
        )
        db.add(task)
        created_tasks.append(task)
        
    await db.commit()
    
    out_tasks = []
    for t in created_tasks:
        await db.refresh(t)
        t_out = _task_out(t)
        out_tasks.append(t_out)
        await publish_event(team_id, "task.created", t_out, user_id=current_user.id)
        
    # Technically we should delete the session here to keep Redis clean, 
    # but the TTL will clear it automatically.
    
    return {"created": out_tasks}
