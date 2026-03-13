from fastapi import APIRouter
from typing import List, Dict, Any
from datetime import date
import uuid

router = APIRouter()

MOCK_LOGS = [
  { "id": 1, "title": 'Morning Standup', "project": 'Internal', "time": '09:00 AM - 09:30 AM', "duration": '30m', "durationMs": 1800000, "status": 'completed', "type": 'meeting' },
  { "id": 2, "title": 'Design System Review', "project": 'Website Redesign', "time": '09:30 AM - 11:00 AM', "duration": '1h 30m', "durationMs": 5400000, "status": 'completed', "type": 'work' },
  { "id": 3, "title": 'Client Feedback Implementation', "project": 'Mobile App', "time": '11:15 AM - 01:00 PM', "duration": '1h 45m', "durationMs": 6300000, "status": 'in-progress', "type": 'work' },
  { "id": 4, "title": 'Lunch Break', "project": 'Personal', "time": '01:00 PM - 02:00 PM', "duration": '1h', "durationMs": 3600000, "status": 'pending', "type": 'break' },
]

@router.get("/")
def get_daily_logs():
    return MOCK_LOGS

@router.post("/")
def create_daily_log(log_in: Dict[str, Any]):
    new_log = log_in.copy()
    new_log["id"] = max([l["id"] for l in MOCK_LOGS], default=0) + 1
    MOCK_LOGS.append(new_log)
    return new_log

@router.put("/{log_id}")
@router.patch("/{log_id}")
def update_daily_log(log_id: int, log_in: Dict[str, Any]):
    global MOCK_LOGS
    for idx, log in enumerate(MOCK_LOGS):
        if log["id"] == log_id:
            updated_log = {**log, **log_in, "id": log_id}
            MOCK_LOGS[idx] = updated_log
            return updated_log
    return {"error": "Log not found"}, 404

@router.delete("/{log_id}")
def delete_daily_log(log_id: int):
    global MOCK_LOGS
    MOCK_LOGS = [l for l in MOCK_LOGS if l["id"] != log_id]
    return {"message": "Deleted log"}

