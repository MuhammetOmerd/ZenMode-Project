from fastapi import APIRouter
from typing import List, Dict, Any

router = APIRouter()

MOCK_TEAM_MEMBERS = [
  { "id": 't1', "name": 'Sarah Jenkins', "role": 'Senior Developer', "department": 'Engineering', "avatar": 'https://picsum.photos/seed/sarah/100/100', "status": 'online' },
  { "id": 't2', "name": 'David Chen', "role": 'Marketing Lead', "department": 'Marketing', "avatar": 'https://picsum.photos/seed/david/100/100', "status": 'in-meeting' },
  { "id": 't3', "name": 'Emily Carter', "role": 'Project Manager', "department": 'Product', "avatar": 'https://picsum.photos/seed/emily/100/100', "status": 'online' },
  { "id": 't4', "name": 'Michael Ross', "role": 'Frontend Engineer', "department": 'Engineering', "avatar": 'https://picsum.photos/seed/michael/100/100', "status": 'offline' },
  { "id": 't5', "name": 'Jessica Wong', "role": 'UX Researcher', "department": 'Design', "avatar": 'https://picsum.photos/seed/jessica/100/100', "status": 'online' },
]

@router.get("/")
def list_team_profiles():
    return MOCK_TEAM_MEMBERS
