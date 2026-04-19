# Backend Integration Design — Items 4, 7, 8
**Date:** 2026-03-14
**Status:** Approved
**Approach:** Hybrid C — component-level API calls, minimal AppContext changes

---

## Scope

| Item | Component | File |
|------|-----------|------|
| 4 | WorkspaceSettings — Add Member, Role Change, Remove | `frontend/src/components/daily-evaluation/WorkspaceSettings.tsx` |
| 7 | InboxView — Mark as Read (backend sync), Reply Modal | `frontend/src/components/daily-evaluation/InboxView.tsx` |
| 8 | ProfileView — Stats, Contribution Graph, Achievements | `frontend/src/components/daily-evaluation/ProfileView.tsx` |

---

## Item 7 — InboxView

### Initial Load
- Keep reading notifications from **AppContext** (no change to initial fetch)
- Only writes (mark as read) are synced to backend

### Mark as Read (backend sync)
- `markNotificationRead(id)` context call + fire-and-forget `notificationsApi.markAsRead(id.toString())`
- `markAllNotificationsRead()` context call + fire-and-forget `notificationsApi.markAllRead()`
- **Type note:** AppContext `id` is `number`, backend expects `string` → always call `.toString()` before API calls
- Errors silently ignored — UI already updated via local context

### Reply Modal
- `useState<number|null>(replyingTo)` — tracks which notification id is being replied to
- Clicking "Reply" sets `replyingTo` to notification id
- Modal: sender name as title, `<textarea>`, "Gönder" + "İptal" buttons
- "Gönder": closes modal + marks notification as read if not already read
- No backend reply endpoint — local only
- Reply button visible for all notifications regardless of read state

### Action Button
- Clicking `notification.action` marks that notification as read (context + backend sync with `.toString()`)

---

## Item 4 — WorkspaceSettings

### Member List
- On mount: `usersApi.list()` → local `useState<User[]>(members)` + `useState<boolean>(loading)`
- Loading state: show spinner or "Yükleniyor..." row while fetching
- Error state: show "Yüklenemedi, tekrar dene" with retry button
- Replaces `teamMembers` from AppContext

### Add Member Modal
3-tab modal (`useState<boolean>(showAddModal)`):

**Tab 1 — Mevcut Kullanıcı**
- Reuse already-loaded `members` list, searchable
- Select user + role dropdown → "Ekle" closes modal (UI-only — no workspace-membership endpoint exists, this is a known limitation until backend adds it)

**Tab 2 — Yeni Kullanıcı**
- Fields: **Ad** + **Rol** only (no email — `usersApi.create` does not support email field)
- "Oluştur" → `usersApi.create({ name, role })` → on success append to local `members` list

**Tab 3 — Email Davet**
- Single email input
- "Davet Gönder" → success toast (local only, no backend invite endpoint)

### Role Change
- **Each row gets own state:** `useState<Record<string, string>>(roleMap)` keyed by member id
  - Replace existing `defaultValue` (uncontrolled) with controlled `value={roleMap[member.id]}`
- `onChange` → set roleMap + call `usersApi.update(member.id, { role: newRole })`
- Row disabled during request; on error revert `roleMap[member.id]` to previous value

### Remove Member
- `window.confirm("Bu üyeyi silmek istediğinizden emin misiniz?")` before deletion
- `usersApi.delete(member.id)` → on success filter from local `members`

---

## Item 8 — ProfileView

### Stats (Reports, Avg Score, Streak)
- On mount: `dailyReportsApi.list()` (already filters by `current_user.id` server-side)
- Derive:
  - **Reports:** `data.length`
  - **Avg Score:** `mean(data.map(r => r.ai_score).filter(Boolean))` or `0` if none
  - **Streak:** Count consecutive days backward from today using `r.report_date`
- Loading skeleton shown during fetch; replace hardcoded 142/94/12

### Contribution Graph
- Replace `generateContributionData()` with real data from same `dailyReportsApi.list()` call
- Build `Set<string>` of `report_date` values (ISO date strings)
- For each of past 52×7 days: `level = dateSet.has(dateStr) ? 3 : 0`
- Note: binary levels (0 or 3) intentional for MVP — multi-level by score is future work

### Achievements
- `rewardsApi.badges()` returns `[{ type, name }]` — list of badge definitions
- `rewardsApi.myRewards()` is **not implemented yet** (always returns `[]`)
- Strategy: call `rewardsApi.badges()` on mount, render badge names from backend
- Since `myRewards()` always returns `[]`, all badges show as locked/unearned (correct behavior until backend implements)
- No hardcoded badge names — use `badge.name` from API response

---

## Conflict Analysis
Files changed: `WorkspaceSettings.tsx`, `InboxView.tsx`, `ProfileView.tsx`
Teammate recent changes: `backend/app/services/`, `health-matrix/page.tsx`, `tsconfig.json`
**No overlap — zero conflict risk.**

> **Before starting:** Run `git pull` to pick up teammate's latest commit.
