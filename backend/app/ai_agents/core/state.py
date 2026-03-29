import json
from typing import TypedDict, Annotated, List, Dict, Any, Optional
import operator
from app.core.redis import get_redis

def merge_messages(list1: list, list2: list) -> list:
    return list1 + list2

class AiTaskState(TypedDict):
    session_id: str
    team_id: str
    user_id: str
    initial_prompt: str
    use_context: bool
    context_tasks: List[Dict[str, Any]]
    messages: Annotated[List[Dict[str, str]], merge_messages]
    draft_tasks: List[Dict[str, Any]]
    is_done: bool


async def save_state(session_id: str, state: AiTaskState):
    """Save the AI workflow state to Redis under a session ID."""
    async for redis in get_redis():
        await redis.setex(
            f"ai_task_session:{session_id}",
            3600,  # 1 hour expiry
            json.dumps(state)
        )
        break

async def load_state(session_id: str) -> Optional[AiTaskState]:
    """Load the AI workflow state from Redis."""
    async for redis in get_redis():
        data = await redis.get(f"ai_task_session:{session_id}")
        if data:
            return json.loads(data)
        return None
        break
