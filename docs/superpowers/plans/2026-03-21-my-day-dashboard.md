# My Day Dashboard Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a personal "My Day" section to the top of the existing `/dashboard` page, showing today's tasks, mood, time worked, XP, and sprint progress — all as expandable animated cards.

**Architecture:** One new backend endpoint (`GET /dashboard/my-day`) aggregates all personal data in a single DB round-trip. The frontend renders a new `MyDaySection` component above the existing workspace content, using a reusable `ExpandableCard` for animated expand/collapse. All existing dashboard content is preserved unchanged.

**Tech Stack:** FastAPI + SQLAlchemy 2.0 async, Next.js 15, TypeScript, Tailwind CSS, Framer Motion 11, Lucide React

**Spec:** `docs/superpowers/specs/2026-03-21-my-day-dashboard-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `backend/app/api/v1/dashboard.py` | MODIFY | Add `GET /my-day` route |
| `backend/tests/test_my_day.py` | CREATE | Backend endpoint tests |
| `frontend/src/lib/api.ts` | MODIFY | Add `MyDayData` TS interface + `dashboardApi.myDay()` |
| `frontend/src/components/dashboard/ExpandableCard.tsx` | CREATE | Reusable animated expand/collapse card |
| `frontend/src/components/dashboard/MyDaySection.tsx` | CREATE | Full personal section (stat bar + 4 widgets) |
| `frontend/src/app/(dashboard)/dashboard/page.tsx` | MODIFY | Wire in `MyDaySection`, fetch `my-day` data |

---

## Chunk 1: Backend Endpoint

### Task 1: Add imports and MOOD_LABELS to dashboard.py

**Files:**
- Modify: `backend/app/api/v1/dashboard.py`

- [ ] **Step 1: Open the file and add imports**

The file currently imports: `from typing import Any`, `from fastapi import ...`, `from sqlalchemy import select`, etc.
Add these imports at the top of `backend/app/api/v1/dashboard.py`:

```python
from datetime import datetime, timezone, timedelta
from app.models.column import Column
from app.models.mood_entry import MoodEntry
from app.models.time_entry import TimeEntry
from app.models.reward import Reward
from app.models.sprint import Sprint, SprintBacklogItem
```

Also add this dict below the existing imports (after `router = APIRouter()`):

```python
_MOOD_LABELS = {
    1: {"label": "Çok Kötü", "emoji": "😫"},
    2: {"label": "Kötü",     "emoji": "😟"},
    3: {"label": "Normal",   "emoji": "😐"},
    4: {"label": "İyi",      "emoji": "😊"},
    5: {"label": "Çok İyi",  "emoji": "🤩"},
}
```

- [ ] **Step 2: Verify the file still imports cleanly**

```bash
cd backend && python -c "from app.api.v1.dashboard import router; print('OK')"
```

Expected: `OK`

---

### Task 2: Write the failing test first (TDD)

**Files:**
- Create: `backend/tests/test_my_day.py`

- [ ] **Step 1: Create test file**

```python
"""Tests for GET /dashboard/my-day endpoint."""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_my_day_requires_auth(client: AsyncClient):
    """Endpoint must return 401 when no token provided."""
    response = await client.get("/api/v1/dashboard/my-day?team_id=test-team")
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_my_day_returns_shape(client: AsyncClient, async_session):
    """Endpoint returns correct shape when authenticated."""
    from app.models.user import User
    from app.core.security import create_access_token
    import uuid

    # Create a test user
    user = User(
        id=str(uuid.uuid4()),
        email="test@example.com",
        full_name="Test User",
        hashed_password="hashed",
        is_active=True,
    )
    async_session.add(user)
    await async_session.commit()

    token = create_access_token(data={"sub": user.id})  # sub = user.id (matches get_current_user)
    headers = {"Authorization": f"Bearer {token}"}

    response = await client.get(
        "/api/v1/dashboard/my-day?team_id=some-team-id",
        headers=headers,
    )
    assert response.status_code == 200
    data = response.json()

    # Check top-level keys
    assert "tasks" in data
    assert "mood" in data
    assert "time" in data
    assert "xp" in data
    assert "sprint" in data

    # Check tasks shape
    assert "mine" in data["tasks"]
    assert "total" in data["tasks"]
    assert "completed" in data["tasks"]

    # Check mood shape
    assert "today" in data["mood"]
    assert "today_emoji" in data["mood"]
    assert "week" in data["mood"]
    assert len(data["mood"]["week"]) == 7

    # Check time shape
    assert "today_minutes" in data["time"]
    assert "active_entry" in data["time"]

    # Check xp shape
    assert "total_points" in data["xp"]
    assert "level" in data["xp"]
    assert "today_points" in data["xp"]
    assert "next_level_points" in data["xp"]
    assert "badges_count" in data["xp"]
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd backend && python -m pytest tests/test_my_day.py -v
```

Expected: FAIL — `404 Not Found` (endpoint doesn't exist yet)

---

### Task 3: Implement GET /my-day endpoint

**Files:**
- Modify: `backend/app/api/v1/dashboard.py`

- [ ] **Step 1: Add the endpoint at the bottom of dashboard.py**

```python
@router.get("/my-day")
async def get_my_day(
    team_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Returns all personal 'My Day' data for the current user in one request."""
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_date = datetime.now(timezone.utc).date()
    # TaskPriority is str+Enum so .value == raw string; dict keys match either way
    PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2, "urgent": 0}

    # ── Tasks ──────────────────────────────────────────────────────
    from sqlalchemy import text
    tasks_r = await db.execute(
        select(Task, Column.title.label("col_title"))
        .join(Column, Task.column_id == Column.id)
        .where(Task.assignee_id == current_user.id)
        .where(Task.team_id == team_id)
    )
    all_task_rows = tasks_r.all()

    done_rows = [r for r in all_task_rows if "tamamlan" in (r.col_title or "").lower()]
    active_rows = [r for r in all_task_rows if "tamamlan" not in (r.col_title or "").lower()]
    active_rows.sort(key=lambda r: PRIORITY_ORDER.get(r.Task.priority, 3))

    task_list = [
        {
            "id": r.Task.id,
            "title": r.Task.title,
            "priority": r.Task.priority,
            "column_title": r.col_title,
        }
        for r in active_rows
    ]

    # ── Mood ───────────────────────────────────────────────────────
    mood_today_r = await db.execute(
        select(MoodEntry)
        .where(MoodEntry.user_id == current_user.id)
        .where(MoodEntry.date == today_str)
        .limit(1)
    )
    mood_today = mood_today_r.scalar_one_or_none()

    week_scores = []
    for i in range(6, -1, -1):
        day = (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        day_r = await db.execute(
            select(MoodEntry.score)
            .where(MoodEntry.user_id == current_user.id)
            .where(MoodEntry.date == day)
            .limit(1)
        )
        week_scores.append(day_r.scalar_one_or_none())

    # ── Time ───────────────────────────────────────────────────────
    time_r = await db.execute(
        select(TimeEntry)
        .where(TimeEntry.user_id == current_user.id)
        .where(TimeEntry.date == today_str)
    )
    time_entries = time_r.scalars().all()

    active_entry = next((e for e in time_entries if e.is_running), None)
    completed_minutes = sum(e.duration_minutes for e in time_entries if not e.is_running)

    running_minutes = 0.0
    if active_entry and active_entry.start_time:
        start = active_entry.start_time
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        running_minutes = (datetime.now(timezone.utc) - start).total_seconds() / 60

    # ── XP ────────────────────────────────────────────────────────
    rewards_r = await db.execute(
        select(Reward)
        .where(Reward.user_id == current_user.id)
        .where(Reward.team_id == team_id)
    )
    rewards = rewards_r.scalars().all()

    total_points = sum(r.points for r in rewards)
    level = total_points // 500
    today_points = sum(
        r.points for r in rewards
        if r.created_at and r.created_at.date() == today_date
    )

    # ── Sprint ────────────────────────────────────────────────────
    sprint_r = await db.execute(
        select(Sprint)
        .where(Sprint.team_id == team_id)
        .where(Sprint.status == "active")
        .order_by(Sprint.created_at.desc())
        .limit(1)
    )
    active_sprint = sprint_r.scalar_one_or_none()

    sprint_data = None
    if active_sprint:
        items_r = await db.execute(
            select(SprintBacklogItem)
            .where(SprintBacklogItem.sprint_id == active_sprint.id)
        )
        items = items_r.scalars().all()
        try:
            from datetime import date as date_cls
            end_date = date_cls.fromisoformat(active_sprint.end_date)
            days_left = max(0, (end_date - today_date).days)
        except (ValueError, TypeError):
            days_left = 0

        sprint_data = {
            "name": active_sprint.name,
            "total_items": len(items),
            "completed_items": sum(1 for item in items if item.column == "done"),
            "days_left": days_left,
        }

    return {
        "tasks": {
            "mine": task_list,
            "total": len(active_rows),
            "completed": len(done_rows),
        },
        "mood": {
            "today": mood_today.score if mood_today else None,
            "today_emoji": _MOOD_LABELS.get(mood_today.score, {}).get("emoji") if mood_today else None,
            "week": week_scores,
        },
        "time": {
            "today_minutes": round(completed_minutes + running_minutes),
            "active_entry": {
                "task_id": active_entry.task_id,
                "task_title": active_entry.task_title or "",
                "start_time": active_entry.start_time.isoformat()
                    if active_entry.start_time else None,
            } if active_entry else None,
        },
        "xp": {
            "total_points": total_points,
            "level": level,
            "today_points": today_points,
            "next_level_points": (level + 1) * 500,
            "badges_count": len(rewards),
        },
        "sprint": sprint_data,
    }
```

- [ ] **Step 2: Run the test**

```bash
cd backend && python -m pytest tests/test_my_day.py -v
```

Expected: Both tests PASS

- [ ] **Step 3: Commit**

```bash
git add backend/app/api/v1/dashboard.py backend/tests/test_my_day.py
git commit -m "feat: add GET /dashboard/my-day aggregated personal endpoint"
```

---

## Chunk 2: Frontend Types + API Client

### Task 4: Add TypeScript interface and API method

**Files:**
- Modify: `frontend/src/lib/api.ts`

- [ ] **Step 1: Find the `dashboardApi` object in api.ts**

Open `frontend/src/lib/api.ts`. Find the `dashboardApi` export (contains `summary` and `stats/upsert` methods).

- [ ] **Step 2: Add the TypeScript interface before the dashboardApi object**

Add this interface near the top of the file or alongside other response interfaces:

```ts
export interface MyDayTask {
  id: string
  title: string
  priority: string | null
  column_title: string
}

export interface MyDayData {
  tasks: {
    mine: MyDayTask[]
    total: number
    completed: number
  }
  mood: {
    today: number | null
    today_emoji: string | null
    week: (number | null)[]
  }
  time: {
    today_minutes: number
    active_entry: {
      task_id: string
      task_title: string
      start_time: string
    } | null
  }
  xp: {
    total_points: number
    level: number
    today_points: number
    next_level_points: number
    badges_count: number
  }
  sprint: {
    name: string
    total_items: number
    completed_items: number
    days_left: number
  } | null
}
```

- [ ] **Step 3: Add myDay method to dashboardApi**

Inside the `dashboardApi` object, add:

```ts
myDay: async (teamId: string): Promise<MyDayData> => {
  const response = await api.get(`/dashboard/my-day?team_id=${teamId}`)
  return response.data as MyDayData
},
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/api.ts
git commit -m "feat: add MyDayData interface and dashboardApi.myDay() client method"
```

---

## Chunk 3: ExpandableCard Component

### Task 5: Create reusable ExpandableCard

**Files:**
- Create: `frontend/src/components/dashboard/ExpandableCard.tsx`

- [ ] **Step 1: Create the directory if needed**

```bash
mkdir -p "frontend/src/components/dashboard"
```

- [ ] **Step 2: Create the component**

```tsx
'use client'

import { useState, useEffect, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'

interface ExpandableCardProps {
  id: string
  collapsed: ReactNode
  expanded: ReactNode
  className?: string
}

export function ExpandableCard({ id, collapsed, expanded, className = '' }: ExpandableCardProps) {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isOpen])

  return (
    <>
      {/* Collapsed card */}
      <motion.div
        layoutId={`myday-card-${id}`}
        onClick={() => setIsOpen(true)}
        className={`bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 cursor-pointer hover:shadow-md hover:border-blue-200 dark:hover:border-blue-700 transition-shadow ${className}`}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
      >
        {collapsed}
      </motion.div>

      {/* Expanded overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setIsOpen(false)}
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

            {/* Expanded card */}
            <motion.div
              layoutId={`myday-card-${id}`}
              className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg max-h-[80vh] overflow-y-auto"
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setIsOpen(false)}
                className="absolute top-3 right-3 z-10 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg transition-colors"
              >
                <X size={14} />
              </button>
              <div className="p-5 pt-10">
                {expanded}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
```

- [ ] **Step 3: TypeScript check**

```bash
cd frontend && npx tsc --noEmit
```

Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/dashboard/ExpandableCard.tsx
git commit -m "feat: add ExpandableCard reusable animated component"
```

---

## Chunk 4: MyDaySection Component

### Task 6: Create MyDaySection with stat bar and 4 widgets

**Files:**
- Create: `frontend/src/components/dashboard/MyDaySection.tsx`

- [ ] **Step 1: Create the component file**

```tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  CheckSquare, SmilePlus, Timer, Zap,
  Clock, Trophy, TrendingUp, AlertCircle,
} from 'lucide-react'
import { MyDayData, MyDayTask } from '@/lib/api'
import { ExpandableCard } from './ExpandableCard'

interface MyDaySectionProps {
  data: MyDayData | null
  loading: boolean
  onMoodSubmit: (score: number, note?: string) => Promise<void>
  wsPrefix: string
  userId: string
  teamId: string
}

// ── Helpers ──────────────────────────────────────────────────────────

const MOOD_LABELS: Record<number, { label: string; emoji: string; color: string }> = {
  1: { label: 'Çok Kötü', emoji: '😫', color: 'text-red-500' },
  2: { label: 'Kötü',     emoji: '😟', color: 'text-orange-500' },
  3: { label: 'Normal',   emoji: '😐', color: 'text-yellow-500' },
  4: { label: 'İyi',      emoji: '😊', color: 'text-green-500' },
  5: { label: 'Çok İyi',  emoji: '🤩', color: 'text-emerald-500' },
}

const PRIORITY_STYLES: Record<string, { dot: string; label: string }> = {
  high:   { dot: 'bg-red-500',    label: 'Yüksek' },
  medium: { dot: 'bg-amber-400',  label: 'Orta' },
  low:    { dot: 'bg-slate-400',  label: 'Düşük' },
}

function formatMinutes(minutes: number): string {
  if (minutes < 1) return '0dk'
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h === 0) return `${m}dk`
  if (m === 0) return `${h}s`
  return `${h}s ${m}dk`
}

function formatElapsed(startTimeISO: string): string {
  const diff = Math.floor((Date.now() - new Date(startTimeISO).getTime()) / 1000)
  const h = Math.floor(diff / 3600)
  const m = Math.floor((diff % 3600) / 60)
  const s = diff % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

// ── Stat Bar ─────────────────────────────────────────────────────────

function StatBar({ data }: { data: MyDayData }) {
  const sprintPct = data.sprint
    ? Math.round((data.sprint.completed_items / Math.max(data.sprint.total_items, 1)) * 100)
    : null

  const stats = [
    {
      label: 'Görevlerim',
      value: `${data.tasks.completed}/${data.tasks.total + data.tasks.completed}`,
      sub: 'tamamlandı',
      color: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300',
    },
    {
      label: 'Bugün',
      value: formatMinutes(data.time.today_minutes),
      sub: 'çalışıldı',
      color: 'bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300',
    },
    {
      label: 'Mood',
      value: data.mood.today ? `${data.mood.today_emoji} ${MOOD_LABELS[data.mood.today]?.label}` : '—',
      sub: data.mood.today ? 'bugün' : 'girilmemiş',
      color: data.mood.today
        ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300'
        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400',
    },
    {
      label: 'XP',
      value: `+${data.xp.today_points}`,
      sub: `bugün · Lv.${data.xp.level}`,
      color: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Sprint',
      value: sprintPct !== null ? `%${sprintPct}` : '—',
      sub: data.sprint ? `${data.sprint.days_left}g kaldı` : 'sprint yok',
      color: data.sprint
        ? 'bg-cyan-50 dark:bg-cyan-900/20 border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300'
        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400',
    },
  ]

  return (
    <div className="flex gap-3 flex-wrap">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`flex-1 min-w-[100px] px-3 py-2 rounded-xl border text-sm font-semibold ${stat.color}`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{stat.label}</p>
          <p className="text-base font-bold leading-tight mt-0.5">{stat.value}</p>
          <p className="text-[10px] opacity-60 mt-0.5">{stat.sub}</p>
        </div>
      ))}
    </div>
  )
}

// ── Widget: Görevlerim ───────────────────────────────────────────────

function TasksWidget({ tasks, wsPrefix }: { tasks: MyDayData['tasks']; wsPrefix: string }) {
  const highCount = tasks.mine.filter(t => t.priority === 'high').length

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-xl">
        <CheckSquare size={16} className="text-blue-600 dark:text-blue-400" />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Bugünkü Görevlerim</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tasks.total} aktif görev
          {highCount > 0 && ` · ${highCount} yüksek öncelikli`}
        </p>
      </div>
    </div>
  )

  const expanded = (
    <div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">Görevlerim</h3>
      {tasks.mine.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-2xl mb-2">🎉</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">Atanmış görev yok</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.mine.map((task: MyDayTask) => {
            const ps = PRIORITY_STYLES[task.priority ?? ''] ?? { dot: 'bg-slate-300', label: task.priority ?? '—' }
            return (
              <Link
                key={task.id}
                href={`${wsPrefix}/tasks`}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors group"
              >
                <div className={`w-2 h-2 rounded-full shrink-0 ${ps.dot}`} />
                <span className="flex-1 text-sm text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-slate-100 leading-snug">
                  {task.title}
                </span>
                <span className="text-[10px] px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded-full shrink-0">
                  {task.column_title}
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )

  return <ExpandableCard id="tasks" collapsed={collapsed} expanded={expanded} />
}

// ── Widget: Mood ─────────────────────────────────────────────────────

function MoodWidget({
  mood,
  onMoodSubmit,
}: {
  mood: MyDayData['mood']
  onMoodSubmit: (score: number, note?: string) => Promise<void>
}) {
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (score: number) => {
    setSubmitting(true)
    await onMoodSubmit(score, note || undefined)
    setSubmitting(false)
  }

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-xl">
        <SmilePlus size={16} className="text-green-600 dark:text-green-400" />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mood Check-in</p>
        {mood.today ? (
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mood.today_emoji} {MOOD_LABELS[mood.today]?.label}
            </p>
            {/* 7-dot sparkline */}
            <div className="flex gap-0.5 items-end">
              {mood.week.map((score, i) => (
                <div
                  key={i}
                  className={`w-1.5 rounded-full ${score ? 'opacity-80' : 'opacity-20'}`}
                  style={{
                    height: `${score ? score * 3 : 4}px`,
                    backgroundColor: score ? MOOD_LABELS[score]?.color.replace('text-', '#').replace('-500', '') : '#94a3b8',
                    // Simple mapping for sparkline colors
                    background: score === 5 ? '#10b981' : score === 4 ? '#22c55e' : score === 3 ? '#eab308' : score === 2 ? '#f97316' : score === 1 ? '#ef4444' : '#e2e8f0',
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 dark:text-slate-500 animate-pulse">Bugün nasılsın? 👆</p>
        )}
      </div>
    </div>
  )

  const expanded = (
    <div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">Mood Check-in</h3>
      {!mood.today ? (
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Bugün nasıl hissediyorsun?</p>
          <div className="flex justify-between gap-2 mb-4">
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                onClick={() => handleSubmit(score)}
                disabled={submitting}
                className="flex-1 flex flex-col items-center gap-1 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all group disabled:opacity-50"
              >
                <span className="text-2xl group-hover:scale-125 transition-transform">
                  {MOOD_LABELS[score].emoji}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight text-center">
                  {MOOD_LABELS[score].label}
                </span>
              </button>
            ))}
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Not ekle (isteğe bağlı)..."
            className="w-full text-sm p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-200 resize-none focus:outline-none focus:border-blue-400 dark:focus:border-blue-500"
            rows={2}
          />
        </div>
      ) : (
        <div>
          <div className="text-center py-4 mb-4">
            <p className="text-4xl mb-2">{mood.today_emoji}</p>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {MOOD_LABELS[mood.today]?.label}
            </p>
          </div>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3">
            Son 7 gün
          </p>
          <div className="flex items-end justify-between gap-1 h-12">
            {mood.week.map((score, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1">
                <div
                  className="w-full rounded-t-sm transition-all"
                  style={{
                    height: score ? `${score * 8}px` : '4px',
                    background: score === 5 ? '#10b981' : score === 4 ? '#22c55e' : score === 3 ? '#eab308' : score === 2 ? '#f97316' : score === 1 ? '#ef4444' : '#e2e8f0',
                    opacity: score ? 1 : 0.3,
                  }}
                />
                <span className="text-[9px] text-slate-400 dark:text-slate-500">
                  {score ? MOOD_LABELS[score]?.emoji : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  return <ExpandableCard id="mood" collapsed={collapsed} expanded={expanded} />
}

// ── Widget: Timer ────────────────────────────────────────────────────

function TimerWidget({ time }: { time: MyDayData['time'] }) {
  const [elapsed, setElapsed] = useState('')

  useEffect(() => {
    if (!time.active_entry) return
    const tick = () => setElapsed(formatElapsed(time.active_entry!.start_time))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [time.active_entry])

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-xl ${time.active_entry ? 'bg-violet-50 dark:bg-violet-900/30' : 'bg-slate-50 dark:bg-slate-900/30'}`}>
        <Timer size={16} className={time.active_entry ? 'text-violet-600 dark:text-violet-400' : 'text-slate-500 dark:text-slate-400'} />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Aktif Timer</p>
        {time.active_entry ? (
          <p className="text-xs text-violet-600 dark:text-violet-400 font-mono">{elapsed} · {time.active_entry.task_title}</p>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">Bugün {formatMinutes(time.today_minutes)} çalışıldı</p>
        )}
      </div>
      {time.active_entry && (
        <div className="ml-auto w-2 h-2 bg-violet-500 rounded-full animate-pulse" />
      )}
    </div>
  )

  const expanded = (
    <div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">Zaman Takibi</h3>
      {time.active_entry ? (
        <div className="text-center py-4">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-violet-100 dark:bg-violet-900/30 rounded-2xl mb-3">
            <Timer size={28} className="text-violet-600 dark:text-violet-400" />
          </div>
          <p className="text-3xl font-mono font-bold text-slate-900 dark:text-slate-100 mb-1">{elapsed}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{time.active_entry.task_title}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Timer'ı durdurmak için Zaman Takibi modülüne git
          </p>
        </div>
      ) : (
        <div className="text-center py-6">
          <p className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-1">
            {formatMinutes(time.today_minutes)}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">bugün çalışıldı</p>
        </div>
      )}
    </div>
  )

  return <ExpandableCard id="timer" collapsed={collapsed} expanded={expanded} />
}

// ── Widget: XP ───────────────────────────────────────────────────────

function XPWidget({ xp }: { xp: MyDayData['xp'] }) {
  const pct = Math.round((xp.total_points % 500) / 500 * 100)

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-xl">
        <Trophy size={16} className="text-amber-600 dark:text-amber-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">XP & Seviye</p>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
            <div className="bg-amber-400 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold shrink-0">Lv.{xp.level}</span>
        </div>
      </div>
      {xp.today_points > 0 && (
        <span className="text-xs text-amber-600 dark:text-amber-400 font-bold shrink-0">+{xp.today_points}</span>
      )}
    </div>
  )

  const expanded = (
    <div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">XP & Seviye</h3>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-2xl mb-2">
          <span className="text-2xl font-black text-amber-600 dark:text-amber-400">{xp.level}</span>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">Seviye {xp.level}</p>
      </div>
      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
          <span>{xp.total_points} XP</span>
          <span>{xp.next_level_points} XP</span>
        </div>
        <div className="bg-slate-200 dark:bg-slate-700 rounded-full h-3 overflow-hidden">
          <div
            className="bg-gradient-to-r from-amber-400 to-amber-500 h-full rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-[10px] text-center text-slate-400 dark:text-slate-500 mt-1">
          {xp.next_level_points - xp.total_points} XP kaldı
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-700">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wider">Bugün</p>
          <p className="text-lg font-bold text-amber-600 dark:text-amber-400">+{xp.today_points}</p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-700">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wider">Rozetler</p>
          <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{xp.badges_count}</p>
        </div>
      </div>
    </div>
  )

  return <ExpandableCard id="xp" collapsed={collapsed} expanded={expanded} />
}

// ── Skeleton ─────────────────────────────────────────────────────────

function MyDaySkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="flex gap-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex-1 h-16 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────

export function MyDaySection({ data, loading, onMoodSubmit, wsPrefix }: MyDaySectionProps) {
  if (loading) return <MyDaySkeleton />
  if (!data) return null

  return (
    <div className="space-y-4">
      {/* Section header */}
      <div className="flex items-center gap-2">
        <Zap size={13} className="text-slate-400 dark:text-slate-500" />
        <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Bugün</h2>
      </div>

      {/* Stat bar */}
      <StatBar data={data} />

      {/* 2×2 widget grid */}
      <div className="grid grid-cols-2 gap-3">
        <TasksWidget tasks={data.tasks} wsPrefix={wsPrefix} />
        <MoodWidget mood={data.mood} onMoodSubmit={onMoodSubmit} />
        <TimerWidget time={data.time} />
        <XPWidget xp={data.xp} />
      </div>
    </div>
  )
}
```

- [ ] **Step 2: TypeScript check**

```bash
cd frontend && npx tsc --noEmit
```

Expected: No errors (fix any type issues that arise)

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/dashboard/MyDaySection.tsx
git commit -m "feat: add MyDaySection component with stat bar and 4 expandable widgets"
```

---

## Chunk 5: Dashboard Page Integration

### Task 7: Wire MyDaySection into dashboard/page.tsx

**Files:**
- Modify: `frontend/src/app/(dashboard)/dashboard/page.tsx`

- [ ] **Step 1: Add imports at the top of dashboard/page.tsx**

After the existing imports, add:

```tsx
import { MyDaySection } from '@/components/dashboard/MyDaySection'
import { MyDayData, dashboardApi, moodApi } from '@/lib/api'
```

Note: `moodApi` may already be imported — check the existing import line `import { tasksApi, dashboardApi, activityApi, notificationsApi, teamsApi } from '@/lib/api'` and add `moodApi` to it if it exists, otherwise also add the mood submit call using the existing API pattern.

- [ ] **Step 2: Add myDay state to the component**

Inside `DashboardPage`, after the existing state declarations, add:

```tsx
const [myDay, setMyDay] = useState<MyDayData | null>(null)
const [myDayLoading, setMyDayLoading] = useState(true)
```

- [ ] **Step 3: Add fetchMyDay function**

After the existing `fetchAll` function, add:

```tsx
const fetchMyDay = async () => {
  const teamId = activeWorkspace?.id
  if (!teamId || teamId === '') {
    setMyDayLoading(false)
    return  // Guard: endpoint requires non-empty team_id (422 otherwise)
  }
  try {
    const result = await dashboardApi.myDay(teamId)
    setMyDay(result)
  } catch {
    // Silent fail — personal section is optional
  } finally {
    setMyDayLoading(false)
  }
}
```

- [ ] **Step 4: Add handleMoodSubmit function**

```tsx
const handleMoodSubmit = async (score: number, note?: string) => {
  if (!user?.id || !activeWorkspace?.id) return
  try {
    await moodApi.submit({
      user_id: user.id,
      score,
      note,
      team_id: activeWorkspace.id,
    })
    await fetchMyDay()
  } catch (e) {
    console.error('Mood submit failed:', e)
  }
}
```

Note: Check `frontend/src/lib/api.ts` for how `moodApi.submit` is defined. If it doesn't exist or uses a different name, use the correct call. The endpoint is `POST /mood`.

- [ ] **Step 5: Call fetchMyDay in useEffect**

Find the existing `useEffect`:
```tsx
useEffect(() => { fetchAll() }, [])
```

Replace with:
```tsx
useEffect(() => {
  fetchAll()
  fetchMyDay()
}, [])
```

- [ ] **Step 6: Render MyDaySection in the JSX**

In the return JSX, find the section header block:
```tsx
{/* Header */}
<div className="flex items-start justify-between flex-wrap gap-3">
```

Add `<MyDaySection>` **after** the closing `</div>` of the header block, and **before** the workspace cards section (`{teams.length > 0 && (`):

```tsx
{/* My Day Personal Section */}
<MyDaySection
  data={myDay}
  loading={myDayLoading}
  onMoodSubmit={handleMoodSubmit}
  wsPrefix={wsPrefix}
  userId={user?.id ?? ''}
  teamId={activeWorkspace?.id ?? ''}
/>
```

- [ ] **Step 7: TypeScript check**

```bash
cd frontend && npx tsc --noEmit
```

Expected: No errors. Fix any import or type issues.

- [ ] **Step 8: Start dev server and verify**

```bash
cd frontend && npm run dev
```

Navigate to `http://localhost:3000/dashboard`. Verify:
- Personal section appears above workspace cards
- Stat bar shows 5 cards
- 4 expandable widget cards render
- Clicking a card animates it open
- Escape or X closes the card
- Mood widget shows "Bugün nasılsın?" if no entry today

- [ ] **Step 9: Final commit**

```bash
git add frontend/src/app/(dashboard)/dashboard/page.tsx
git commit -m "feat: integrate MyDaySection into dashboard page"
```

---

## Done ✅

After all tasks complete:
- `GET /dashboard/my-day` returns aggregated personal data
- Dashboard page shows personal section with stat bar + 4 expandable widgets
- Mood submission works inline without page reload
- Existing workspace content is unchanged
- All TypeScript types are strict (no `any` on new code)

**Run final check:**
```bash
cd backend && python -m pytest tests/test_my_day.py -v
cd frontend && npx tsc --noEmit
```

Both should pass with no errors.
