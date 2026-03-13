from fastapi import APIRouter
from typing import List, Dict, Any

router = APIRouter()

MOCK_NOTIFICATIONS: List[Dict[str, Any]] = [
  { "id": 1, "type": "mention", "sender": "Sarah Jenkins", "content": "Mentioned you in Daily Report discussion.", "time": "10 mins ago", "read": False, "avatar": "https://picsum.photos/seed/sarah/100/100" },
  { "id": 2, "type": "alert", "sender": "System Monitor", "content": "Team productivity dropped 12% this week.", "time": "1 hour ago", "read": False },
  { "id": 3, "type": "task", "sender": "David Chen", "content": "Assigned you a new task: \"Update landing page copy\".", "time": "3 hours ago", "read": True, "avatar": "https://picsum.photos/seed/david/100/100" },
  { "id": 4, "type": "success", "sender": "Project Manager", "content": "Approved your pull request for the new feature.", "time": "Yesterday", "read": True },
  { "id": 5, "type": "reminder", "sender": "System", "content": "Daily Report Pending. Due in 2 hours.", "time": "2 hours ago", "read": False, "action": "Submit Now" },
]

@router.get("/")
def get_notifications():
    return MOCK_NOTIFICATIONS

@router.put("/{notification_id}/read")
def mark_notification_read(notification_id: int):
    global MOCK_NOTIFICATIONS
    for notif in MOCK_NOTIFICATIONS:
        if notif["id"] == notification_id:
            notif["read"] = True
            return notif
    return {"error": "Notification not found"}, 404

@router.put("/read-all")
def mark_all_notifications_read():
    global MOCK_NOTIFICATIONS
    for notif in MOCK_NOTIFICATIONS:
        notif["read"] = True
    return {"message": "All notifications marked as read"}
