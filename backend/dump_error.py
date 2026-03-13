import sys
import traceback

try:
    import app.models.task
except Exception:
    with open("error_trace.txt", "w", encoding="utf-8") as f:
        traceback.print_exc(file=f)
