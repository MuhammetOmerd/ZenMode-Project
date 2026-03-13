"""
Columns API — migrated from teamai-server/routes/tasks.js (/columns endpoint)
"""
from fastapi import APIRouter

from app.data.data_store import get_table

router = APIRouter()


@router.get("/")
async def list_columns():
    columns = get_table("columns")
    tasks = get_table("tasks")

    result = sorted(
        [
            {**c, "count": sum(1 for t in tasks if t.get("column_id") == c["id"])}
            for c in columns
        ],
        key=lambda x: x.get("position", 0),
    )
    return result
