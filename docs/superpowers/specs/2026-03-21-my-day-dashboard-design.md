# My Day Dashboard — Design Spec
**Date:** 2026-03-21
**Status:** Approved (v2 — post spec review)
**Scope:** Enhance existing `/dashboard` page with personal "My Day" section

---

## 1. Overview

The current dashboard is workspace-centric. This spec adds a personal **"My Day"** section at the top of the existing `dashboard/page.tsx`, making it the first thing users see.

The section uses **expandable cards**: each widget shows a compact stat summary by default. Clicking expands it inline with a Framer Motion spring animation (damping: 28, stiffness: 350). Clicking again or pressing Escape collapses. All 4 cards are independent (not accordion — multiple can be open at once). Default state: all collapsed.

All existing dashboard content (workspace cards, summary panel, activities, module shortcuts sidebar) is **preserved unchanged** below the personal section.

---

## 2. Backend: New Endpoint

### `GET /dashboard/my-day?team_id={team_id}`

File: `backend/app/api/v1/dashboard.py` — add new route to existing router.

#### Response shape

```json
{
  "tasks": {
    "mine": [
      { "id": "...", "title": "Auth bug fix", "priority": "high", "column_title": "In Progress" }
    ],
    "total": 5,
    "completed": 2
  },
  "mood": {
    "today": null,
    "today_emoji": null,
    "week": [3, 4, null, 4, 5, 4, null]
  },
  "time": {
    "today_minutes": 210,
    "active_entry": {
      "task_id": "...",
      "task_title": "Auth bug fix",
      "start_time": "2026-03-21T09:00:00Z"
    }
  },
  "xp": {
    "total_points": 1240,
    "level": 7,
    "today_points": 120,
    "next_level_points": 1500,
    "badges_count": 4
  },
  "sprint": null
}
```

#### Query logic (explicit)

**tasks:**
```python
tasks = await db.execute(
    select(Task, Column.title.label("column_title"))
    .join(Column, Task.column_id == Column.id)
    .where(Task.assignee_id == current_user.id)
    .where(Task.team_id == team_id)
)
# Exclude done: "tamamlan" in column_title.lower()
# NOTE: This is the same heuristic used in existing dashboard.py — it is a known MVP limitation.
# Teams naming their done column in English ("Done", "Finished") won't be excluded.
# Acceptable for current product stage; can be fixed later with a Column.is_done bool flag.
# Sort: priority order high→medium→low (map to int: high=0, medium=1, low=2, None=3)
# Return slim projection: id, title, priority, column_title
# completed = count of tasks in done columns (same heuristic)
```

**mood:**
```python
today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
# today: MoodEntry where user_id==current_user.id AND date==today_str, return first or None
# emoji: derived from MOOD_LABELS dict in mood.py — not stored in DB
# week: last 7 days [6 days ago ... today], index 0 = oldest, index 6 = today
#   for each day: fetch MoodEntry.score or null if no entry
```

**time:**
```python
today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
entries = select(TimeEntry).where(
    TimeEntry.user_id == current_user.id,
    TimeEntry.date == today_str
)
# today_minutes = sum(e.duration_minutes for e if not e.is_running)
#   + (now - running_entry.start_time).seconds/60 if running entry exists
# active_entry = first entry where is_running==True, return {task_id, task_title, start_time}
```

**xp:**
```python
rewards = select(Reward).where(
    Reward.user_id == current_user.id,
    Reward.team_id == team_id
)
# total_points = sum(r.points)
# level = total_points // 500
# next_level_points = (level + 1) * 500
# today_points = sum(r.points for r if r.created_at.date() == today UTC)
# NOTE: created_at is set at DB insertion time (TimestampMixin, server_default=now()).
# Rewards are earned in real-time in this product — no backdating.
# This is accurate for MVP. A dedicated daily_xp_log table is future work.
# badges_count = count of rewards
```

**sprint:**
```python
sprint = select(Sprint).where(
    Sprint.team_id == team_id,
    Sprint.status == "active"  # Only "active" sprints, not "planning" or "completed"
).order_by(Sprint.created_at.desc()).first()
# If None: return null for "sprint" key
# days_left: parse end_date (format: "YYYY-MM-DD" string) → date object
#   days_left = max(0, (end_date_parsed - today).days)
# completed_items: SprintBacklogItems where sprint_id==sprint.id AND column=="done"
# total_items: all SprintBacklogItems where sprint_id==sprint.id
```

---

## 3. Frontend

### 3.1 New TypeScript Interface

Add to `frontend/src/lib/api.ts`:

```ts
export interface MyDayTask {
  id: string
  title: string
  priority: string | null
  column_title: string
}

export interface MyDayData {
  tasks: { mine: MyDayTask[]; total: number; completed: number }
  mood: { today: number | null; today_emoji: string | null; week: (number | null)[] }
  time: { today_minutes: number; active_entry: { task_id: string; task_title: string; start_time: string } | null }
  xp: { total_points: number; level: number; today_points: number; next_level_points: number; badges_count: number }
  sprint: { name: string; total_items: number; completed_items: number; days_left: number } | null
}
```

Add to `dashboardApi` in `api.ts`:
```ts
myDay: async (teamId: string): Promise<MyDayData> => {
  const res = await api.get(`/dashboard/my-day?team_id=${teamId}`)
  return res.data
}
```

### 3.2 New `ExpandableCard` Component

**File:** `frontend/src/components/dashboard/ExpandableCard.tsx`

```tsx
interface ExpandableCardProps {
  id: string           // used for layoutId
  collapsed: ReactNode
  expanded: ReactNode
  className?: string
}
```

- Uses `motion.div` with `layoutId={id}`
- `isOpen` state: boolean, default `false`
- When open: renders an `AnimatePresence` overlay with `motion.div` backdrop (bg-black/30 blur-sm), and expanded content centered or inline
- Close: click backdrop, click X button, or Escape key (`useEffect` keydown listener)
- Spring config: `{ type: "spring", damping: 28, stiffness: 350 }`
- Pattern mirrors existing workspace popup in `dashboard/page.tsx`

### 3.3 New `MyDaySection` Component

**File:** `frontend/src/components/dashboard/MyDaySection.tsx`

Props:
```ts
interface MyDaySectionProps {
  data: MyDayData | null
  loading: boolean
  onMoodSubmit: (score: number, note?: string) => Promise<void>
  wsPrefix: string  // for task navigation links
  userId: string    // for mood submission (POST /mood requires user_id in body)
  teamId: string
}
```

Layout:
```
[Stat Bar — 5 compact always-visible cards]

[2×2 grid of expandable widget cards]
┌──────────────────────┬──────────────┐
│   Bugünkü Görevlerim │  Mood        │
│   (expandable)       │  (expandable)│
├──────────────────────┼──────────────┤
│   Aktif Timer        │  XP & Seviye │
│   (expandable)       │  (expandable)│
└──────────────────────┴──────────────┘
```

**Stat Bar (always visible, not expandable):**
5 compact inline stat cards in a single `flex` row:

| # | Label | Value | Color |
|---|-------|-------|-------|
| 1 | Görevlerim | `{completed}/{total}` tamamlandı | blue |
| 2 | Bugün | `{Xh Ym}` çalışıldı | violet |
| 3 | Mood | `{emoji} {label}` or `— Girilmemiş` | green/slate |
| 4 | XP | `+{today} bugün · Lv.{level}` | amber |
| 5 | Sprint | `%{progress} · {days_left}g kaldı` or `Sprint yok` | cyan/slate |

**Widget 1: Bugünkü Görevlerim**
- Collapsed: "{total} aktif görev · {high_count} yüksek öncelikli"
- Expanded: scrollable list of `MyDayTask[]`, priority dot + title + column badge. Click navigates to `${wsPrefix}/tasks`
- Empty state: "Atanmış görev yok 🎉"

**Widget 2: Mood Check-in**
- Collapsed:
  - Not entered today: "Bugün nasılsın? 👆" with subtle `animate-pulse` on the question mark
  - Entered: `{today_emoji} {label}` + 7-dot mini sparkline (colored dots)
- Expanded:
  - Not entered: 5 large emoji buttons (😫😟😐😊🤩), optional `<textarea>` note, submit button → calls `onMoodSubmit(score, note)`
  - Entered: 7-day mood history (colored bar chart) + today's score + note
- Mood requires `userId` from auth store (passed as prop)

**Widget 3: Aktif Timer**
- Collapsed:
  - Running: task name + live elapsed counter (updated every second via `setInterval`)
  - Not running: "Bugün {Xh Ym} çalışıldı"
- Expanded:
  - Running: task title + large clock display + "Durdur" button (calls existing `POST /time_tracking/stop`)
  - Not running: list of today's time entries (task title → duration) + total
- Live elapsed: computed as `Math.floor((Date.now() - new Date(active_entry.start_time).getTime()) / 1000)` updated every second

**Widget 4: XP & Seviye**
- Collapsed: "Lv.{level}" badge + XP progress bar + "+{today_points} bugün"
- Expanded: large progress bar to next level, `{total_points}/{next_level_points}` label, badges count, "Bu hafta kazanılan" (derived from `today_points` × 7 approximation or just show `today_points`)

### 3.4 Modified `dashboard/page.tsx`

- Add `myDay: MyDayData | null` and `myDayLoading: boolean` to state
- Add `fetchMyDay()` async function (calls `dashboardApi.myDay(teamId)`)
- Run `fetchMyDay()` in parallel with existing `fetchAll()` — both called from same `useEffect`
- Add `handleMoodSubmit` async function: calls `POST /mood` API then refetches `fetchMyDay()` only
- Render `<MyDaySection>` between Header and Workspace Cards sections
- Add imports: `MyDaySection` from components, `MyDayData` type

**Loading/error:** if `myDayLoading` is true, `MyDaySection` renders skeleton cards (same slate pulse pattern used elsewhere in the page). If fetch fails, section renders empty state without blocking page.

---

## 4. File List

| File | Action |
|------|--------|
| `backend/app/api/v1/dashboard.py` | MODIFY — add `GET /my-day` route |
| `frontend/src/lib/api.ts` | MODIFY — add `MyDayData` interface + `dashboardApi.myDay()` |
| `frontend/src/components/dashboard/ExpandableCard.tsx` | CREATE |
| `frontend/src/components/dashboard/MyDaySection.tsx` | CREATE |
| `frontend/src/app/(dashboard)/dashboard/page.tsx` | MODIFY — add MyDaySection + myDay state |

---

## 5. Non-Goals

- No WebSocket (separate feature)
- No new Alembic migration (all data in existing tables)
- No changes to workspace section, sidebar, or workspace popup modal
- No mobile-specific layout changes beyond what Tailwind responsive classes provide
