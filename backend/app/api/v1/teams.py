"""
Teams API Routes - In-Memory Mock
"""
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Query

router = APIRouter()

# In-memory mock data matching the frontend's initialWorkspaces structure
MOCK_TEAMS = [
  { "id": 1, "name": 'Marketing Team', "color": 'bg-blue-500', "members": 15, "lastActive": 'Created 2 months ago', "tasks": 24, "health": 92, "healthStatus": 'Excellent', "memberAvatars": ['https://picsum.photos/seed/sarah/100/100', 'https://picsum.photos/seed/david/100/100', 'https://picsum.photos/seed/emily/100/100'], "channels": ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { "id": 2, "name": 'Dev Squad Alpha', "color": 'bg-purple-500', "members": 11, "lastActive": 'Updated 2 hours ago', "tasks": 45, "health": 83, "healthStatus": 'Good', "memberAvatars": ['https://picsum.photos/seed/michael/100/100', 'https://picsum.photos/seed/jessica/100/100', 'https://picsum.photos/seed/alex/100/100'], "channels": ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { "id": 3, "name": 'Sales Dept', "color": 'bg-blue-600', "members": 18, "lastActive": 'Active now', "tasks": 12, "health": 76, "healthStatus": 'Needs Focus', "memberAvatars": ['https://picsum.photos/seed/john/100/100', 'https://picsum.photos/seed/jane/100/100', 'https://picsum.photos/seed/bob/100/100'], "channels": ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { "id": 4, "name": 'Design Team', "color": 'bg-rose-500', "members": 9, "lastActive": 'Created 5 days ago', "tasks": 8, "health": 95, "healthStatus": 'Excellent', "memberAvatars": ['https://picsum.photos/seed/alice/100/100', 'https://picsum.photos/seed/charlie/100/100', 'https://picsum.photos/seed/dave/100/100'], "channels": ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { "id": 5, "name": 'HR & Culture', "color": 'bg-emerald-500', "members": 8, "lastActive": 'Updated today', "tasks": 5, "health": 98, "healthStatus": 'Excellent', "memberAvatars": ['https://picsum.photos/seed/eve/100/100', 'https://picsum.photos/seed/frank/100/100', 'https://picsum.photos/seed/grace/100/100'], "channels": ['general', 'daily-updates', 'project-alpha', 'announcements'] },
  { "id": 6, "name": 'Customer Support', "color": 'bg-indigo-500', "members": 23, "lastActive": 'Updated 1 hour ago', "tasks": 30, "health": 82, "healthStatus": 'Good', "memberAvatars": ['https://picsum.photos/seed/heidi/100/100', 'https://picsum.photos/seed/ivan/100/100', 'https://picsum.photos/seed/judy/100/100'], "channels": ['general', 'daily-updates', 'project-alpha', 'announcements'] },
]

@router.get("/")
def get_teams(is_admin: bool = Query(False, description="Whether the user is an admin viewing all teams")):
    """
    Get all teams. 
    If is_admin is True, returns all.
    If is_admin is False, simulating an employee, returns only a subset.
    """
    if is_admin:
        return MOCK_TEAMS
    
    # Simulate employee belonging to only ID 1 (Marketing Team) and ID 4 (Design Team)
    user_teams = [team for team in MOCK_TEAMS if team["id"] in [1, 4]]
    return user_teams

@router.post("/")
def create_team(team: Dict[str, Any]):
    new_team = team.copy()
    new_team["id"] = max([t["id"] for t in MOCK_TEAMS], default=0) + 1
    # Adding mock defaults
    if "health" not in new_team:
        new_team["health"] = 100
    if "healthStatus" not in new_team:
        new_team["healthStatus"] = "Excellent"
    if "members" not in new_team:
        new_team["members"] = 1
    if "memberAvatars" not in new_team:
        new_team["memberAvatars"] = []
    if "channels" not in new_team:
        new_team["channels"] = ['general']
    if "tasks" not in new_team:
        new_team["tasks"] = 0
    if "lastActive" not in new_team:
        new_team["lastActive"] = "Just now"
        
    MOCK_TEAMS.append(new_team)
    return new_team

@router.put("/{team_id}")
def update_team(team_id: int, team_update: Dict[str, Any]):
    global MOCK_TEAMS
    for idx, team in enumerate(MOCK_TEAMS):
        if team["id"] == team_id:
            # Update fields
            updated_team = {**team, **team_update, "id": team_id} # ensure ID doesn't change
            MOCK_TEAMS[idx] = updated_team
            return updated_team
    return {"error": "Team not found"}, 404

@router.delete("/{team_id}")
def delete_team(team_id: int):
    global MOCK_TEAMS
    MOCK_TEAMS = [t for t in MOCK_TEAMS if t["id"] != team_id]
    return {"message": "Deleted"}
