# Design Spec: JSON → PostgreSQL Full Migration

**Date:** 2026-03-19
**Status:** Draft — pending implementation
**Scope:** Migrate JSON-backed API endpoints to PostgreSQL with team (workspace) scoping

---

## Problem

The backend uses a flat `teamai_data.json` file as a database. All workspaces see the same data because there is no `team_id` filtering. The existing PostgreSQL + SQLAlchemy infrastructure is already live and working (used by auth, teams, daily_logs, profiles, rewards).

---

## Goal

Every entity is stored in PostgreSQL, scoped to a `team_id`. Users in different teams see only their own data. The frontend makes zero changes — only the backend changes.

---

## Architecture

```
Frontend (no changes)
  ↓  same URLs, same request format
FastAPI
  ↓  JWT → current_user → active team_id
PostgreSQL (team-scoped queries)
```

### Team Scoping Pattern

Every new endpoint follows this pattern (consistent with existing `risks.py`):

```python
@router.get("")
async def list_tasks(
    team_id: str,  # required query param
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user)
):
    result = await db.execute(select(Task).where(Task.team_id == team_id))
    return result.scalars().all()
```

### Active Team Resolution

`team_id` is passed as a **query parameter** in all new endpoints — this is the pattern already used by `risks.py` and is the most explicit and debuggable approach. No implicit resolution from JWT needed.

The frontend already sends `team_id` context (visible in existing API calls). Where it does not, it will be added as a small frontend change per endpoint.

---

## Naming Conflict Resolution: risk.py vs risks.py

Two files currently exist:
- `risk.py` — JSON-backed, registers route prefix `/risk`
- `risks.py` — SQLAlchemy-backed, registers route prefix `/risks`

**Resolution:** `risks.py` becomes the canonical file (already uses SQLAlchemy). `risk.py` is deleted after Group 1 migration. The route prefix is unified to `/risks` and any frontend calls to `/risk` are updated.

---

## Migration Groups

### Group 1 — Core + Dashboard + Workflow + Risk (Priority: High)

#### Required: Update Alembic env.py

Before writing any migration, add all new model imports to `backend/alembic/env.py`:

```python
from app.models import user, team, task, daily_report, reward
# ADD:
from app.models import column, workflow_node, workflow_dependency, bottleneck
from app.models import dashboard_stat, risk_scenario, ai_suggestion, project_velocity
```

Without this, Alembic autogenerate will not detect the new tables.

#### New SQLAlchemy Models

| Model | Key Fields | Notes |
|-------|-----------|-------|
| `Column` | `team_id` (FK→teams), `title`, `position` | Created FIRST in migration (Task.column_id depends on it) |
| `Task` (extend existing) | add `team_id` (FK→teams), `column_id` (FK→columns), `points`, `tags` (JSON), `progress`, `assignee_avatar`, `priority` | Existing fields kept |
| `WorkflowNode` | `team_id`, `name`, `department_name` (string, replaces ambiguous `team` field), `progress`, `status`, `x`, `y` | |
| `WorkflowDependency` | `team_id`, `source_id` (FK→workflow_nodes), `target_id` (FK→workflow_nodes) | |
| `Bottleneck` | `team_id`, `name`, `severity`, `delay_days`, `assigned_to` | |
| `DashboardStat` | `team_id`, `key`, `value` (JSON) | UniqueConstraint on `(team_id, key)` — upsert on write |
| `RiskScenario` | `team_id`, `scenario_type` (optimistic/realistic/pessimistic), `data` (JSON) | UniqueConstraint on `(team_id, scenario_type)` |
| `AiSuggestion` | `team_id`, `title`, `description`, `impact`, `recommendation` | |
| `ProjectVelocity` | `team_id`, `period`, `value` | |

**All models get `Index('ix_<table>_team_id', 'team_id')` for query performance.**

#### Migration File: `GROUP_1_core_workflow_risk.py`

Table creation order (FK dependencies):
1. `columns` table
2. Alter `tasks` table (add columns, then add FK to `columns`)
3. `workflow_nodes` table
4. `workflow_dependencies` table (FK to `workflow_nodes`)
5. `bottlenecks` table
6. `dashboard_stats` table
7. `risk_scenarios` table
8. `ai_suggestions` table
9. `project_velocity` table

#### Task.tags Column Type

`tags` is stored as `JSON` (not `ARRAY`), for cross-database compatibility. Shape: `["tag1", "tag2"]`. Defaults to `[]`.

#### Endpoints Rewritten

| File | From → To |
|------|-----------|
| `tasks.py` | JSON store → SQLAlchemy, full CRUD + move + batch |
| `columns.py` | JSON store → SQLAlchemy, full CRUD |
| `workflow.py` | JSON store → SQLAlchemy (WorkflowNode, WorkflowDependency, Bottleneck) |
| `dashboard.py` | JSON store → SQLAlchemy (DashboardStat) |
| `risk.py` | **DELETED** — replaced by updated `risks.py` |
| `risks.py` | Extended to cover all risk endpoint needs |
| `ai.py` | JSON store → SQLAlchemy (AiSuggestion) |

#### Seed on Team Creation

In `teams.py` POST endpoint (after `crud_team.create_team` returns the new team), within the same DB session:

```python
default_columns = [
    Column(team_id=team.id, title="Yapılacaklar", position=0),
    Column(team_id=team.id, title="Devam Ediyor",  position=1),
    Column(team_id=team.id, title="İncelemede",    position=2),
    Column(team_id=team.id, title="Tamamlandı",    position=3),
]
db.add_all(default_columns)
await db.commit()
```

---

### Group 2 — Notifications & Activity Log (Priority: Medium)

#### Required: Update Alembic env.py

```python
from app.models import notification, activity_log  # ADD
```

#### New SQLAlchemy Models

| Model | Key Fields |
|-------|-----------|
| `Notification` | `team_id`, `user_id` (FK→users), `message`, `type`, `is_read` (bool, default False) |
| `ActivityLog` | `team_id`, `user_id` (FK→users), `action`, `entity_type`, `entity_id`, `metadata` (JSON) |

**Both get `Index` on `team_id`.**

#### Migration File: `GROUP_2_notifications_activity.py`

Table creation order:
1. `notifications` table
2. `activity_logs` table

#### Endpoints Rewritten

| File | Changes |
|------|---------|
| `notifications.py` | JSON store → SQLAlchemy |
| `activity.py` | JSON store → SQLAlchemy |

---

### Group 3 — Low Priority (Deferred)

`TimeEntry`, `Sprint`, `MoodEntry`, `Reward`, `SkillTree`, `Export` remain on JSON store.

#### data_store.py Removal Safety

`data_store.py` is NOT deleted until Group 3 migration is complete. After Group 1+2, only the Group 3 files still import it. This is safe — the API server starts without errors because `data_store.py` still exists.

The deletion of `data_store.py` is the final step of Group 3, not Group 2.

---

## Data: Fresh Start

- No data migration from `teamai_data.json`
- Database starts empty (each team gets 4 seed columns automatically)
- `teamai_data.json` kept as archive until Group 3 is complete, then deleted along with `data_store.py`

---

## Empty State Handling

All list endpoints return `[]` or sensible defaults when no data exists. No crashes. Example:

```python
result = await db.execute(select(Task).where(Task.team_id == team_id))
return result.scalars().all()  # returns [] if no tasks
```

---

## Success Criteria

- [ ] Two different teams see completely separate tasks, workflow, dashboard data
- [ ] New team creation auto-creates 4 default columns
- [ ] All Group 1+2 endpoints return real PostgreSQL data
- [ ] No 500 errors on empty state
- [ ] `risk.py` deleted, `risks.py` is canonical
- [ ] Alembic env.py updated with all new model imports
- [ ] `data_store.py` still exists and serves Group 3 endpoints without errors
- [ ] Existing auth, teams, daily_logs endpoints continue working unchanged
