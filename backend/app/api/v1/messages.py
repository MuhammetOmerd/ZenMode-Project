from fastapi import APIRouter
from typing import List, Dict, Any

router = APIRouter()

MOCK_MESSAGES: Dict[int, List[Dict[str, Any]]] = {
  1: [
    { "id": 1, "senderId": "t1", "text": "Hey team, how is the new feature coming along?", "time": "10:00 AM" },
    { "id": 2, "senderId": "t2", "text": "Almost done! Just finishing up the tests.", "time": "10:05 AM" },
    { "id": 3, "senderId": "t3", "text": "Great, let me know when it is ready for review.", "time": "10:15 AM" },
  ],
  2: [
    { "id": 1, "senderId": "t4", "text": "Good morning, team!", "time": "09:00 AM" },
    { "id": 2, "senderId": "t5", "text": "Morning! Ready for today's sprint?", "time": "09:05 AM" },
  ],
}

@router.get("/")
def get_all_messages():
    """Returns all workspace messages keyed by workspace ID."""
    return MOCK_MESSAGES

@router.get("/{workspace_id}")
def get_workspace_messages(workspace_id: int):
    """Returns messages for a specific workspace."""
    return MOCK_MESSAGES.get(workspace_id, [])

@router.post("/{workspace_id}")
def add_workspace_message(workspace_id: int, message: Dict[str, Any]):
    """Adds a message to a workspace."""
    if workspace_id not in MOCK_MESSAGES:
        MOCK_MESSAGES[workspace_id] = []
    new_msg = message.copy()
    new_msg["id"] = len(MOCK_MESSAGES[workspace_id]) + 1
    MOCK_MESSAGES[workspace_id].append(new_msg)
    return new_msg
