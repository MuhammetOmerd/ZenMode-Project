"""
In-memory JSON data store — Python equivalent of teamai-server/data.js
"""
import json
import threading
from pathlib import Path

_data_path = Path(__file__).parent / "teamai_data.json"
_lock = threading.Lock()

# Load data once at import time
with open(_data_path, "r", encoding="utf-8") as f:
    db_data: dict = json.load(f)


def save_data() -> None:
    """Persist current in-memory state to JSON file."""
    with _lock:
        with open(_data_path, "w", encoding="utf-8") as f:
            json.dump(db_data, f, ensure_ascii=False, indent=2)


def get_table(name: str) -> list:
    """Return table list by name, create if missing."""
    if name not in db_data:
        db_data[name] = []
    return db_data[name]


def get_next_id(name: str) -> int:
    """Auto-increment integer ID for a table."""
    table = get_table(name)
    if not table:
        return 1
    max_id = max((row.get("id", 0) for row in table if isinstance(row.get("id"), (int, float))), default=0)
    return int(max_id) + 1


def parse_id(raw: str):
    """Parse path param — return int if numeric, else str."""
    try:
        return int(raw)
    except (ValueError, TypeError):
        return raw


def find_index(table: list, item_id) -> int:
    """Find index of item by id (supports int or str)."""
    for i, row in enumerate(table):
        if row.get("id") == item_id:
            return i
    # Try int/str conversion
    for i, row in enumerate(table):
        rid = row.get("id")
        try:
            if int(rid) == int(item_id):
                return i
        except (ValueError, TypeError):
            pass
        if str(rid) == str(item_id):
            return i
    return -1


def parse_tags(tags):
    """Parse tags field — handle both JSON string and list."""
    if isinstance(tags, str):
        try:
            return json.loads(tags) if tags else []
        except json.JSONDecodeError:
            return []
    if isinstance(tags, list):
        return tags
    return []
