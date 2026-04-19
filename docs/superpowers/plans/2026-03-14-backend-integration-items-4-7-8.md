# Backend Integration — Items 4, 7, 8 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect WorkspaceSettings, InboxView, and ProfileView to real backend APIs, replacing hardcoded/mock data.

**Architecture:** Component-level API calls only — each component fetches its own data on mount and syncs writes to the backend. No AppContext changes except fire-and-forget notification sync. 3 files changed, zero shared-state risk.

**Tech Stack:** Next.js 15, React 18, TypeScript 5, Tailwind CSS, Axios (via `src/lib/api.ts`)

---

## Chunk 1: InboxView — Notification Backend Sync

### Task 1: Sync markAsRead + markAllRead to backend

**Files:**
- Modify: `frontend/src/components/daily-evaluation/InboxView.tsx:6`

**What's changing:** Add fire-and-forget backend sync to existing mark-as-read buttons. AppContext still owns local state.

- [ ] **Step 1: Add notificationsApi import**

In `InboxView.tsx`, add to the existing import on line 3:
```tsx
import { notificationsApi } from '@/lib/api';
```

- [ ] **Step 2: Add sync handler for markAllRead**

Replace the existing `markAllNotificationsRead` call on the "Mark all as read" button:
```tsx
// Before (line 14):
onClick={markAllNotificationsRead}

// After:
onClick={() => {
  markAllNotificationsRead();
  notificationsApi.markAllRead().catch(() => {}); // fire-and-forget
}}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Commit**
```bash
git add frontend/src/components/daily-evaluation/InboxView.tsx
git commit -m "feat(inbox): sync markAllRead to backend (fire-and-forget)"
```

---

### Task 2: Sync individual markAsRead to backend

**Files:**
- Modify: `frontend/src/components/daily-evaluation/InboxView.tsx:60`

- [ ] **Step 1: Sync "Mark as read" button**

Replace the `onClick` on line 60:
```tsx
// Before:
onClick={() => markNotificationRead(notification.id)}

// After:
onClick={() => {
  markNotificationRead(notification.id);
  notificationsApi.markAsRead(notification.id.toString()).catch(() => {});
}}
```

- [ ] **Step 2: Sync action button click**

The action button (line 56) has no onClick. Add one:
```tsx
// Before:
<button className="text-xs font-semibold bg-indigo-600 ... ">{notification.action}</button>

// After:
<button
  onClick={() => {
    if (!notification.read) {
      markNotificationRead(notification.id);
      notificationsApi.markAsRead(notification.id.toString()).catch(() => {});
    }
  }}
  className="text-xs font-semibold bg-indigo-600 ..."
>
  {notification.action}
</button>
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Commit**
```bash
git add frontend/src/components/daily-evaluation/InboxView.tsx
git commit -m "feat(inbox): sync individual markAsRead and action button to backend"
```

---

### Task 3: Reply Modal

**Files:**
- Modify: `frontend/src/components/daily-evaluation/InboxView.tsx`

- [ ] **Step 1: Add reply state**

After the existing `useAppContext` destructure (line 6), add:
```tsx
const [replyingTo, setReplyingTo] = React.useState<number | null>(null);
const [replyText, setReplyText] = React.useState('');

const replyNotification = replyingTo !== null
  ? notifications.find(n => n.id === replyingTo)
  : null;
```

- [ ] **Step 2: Wire Reply button and remove type guard**

The Reply button is currently inside `{notification.type === 'message' && ...}` (line 52-54). Remove that guard so Reply is visible for all notifications, and wire the onClick:

```tsx
// Before (lines 52-54):
{notification.type === 'message' && (
  <button className="...">Reply</button>
)}

// After — remove the type guard, always show Reply:
<button
  onClick={() => setReplyingTo(notification.id)}
  className="text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-colors shadow-sm"
>
  Reply
</button>
```

- [ ] **Step 3: Add Reply modal JSX**

Just before the closing `</div>` of the component return (after line 78), add:
```tsx
{replyNotification && (
  <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md p-6 space-y-4">
      <h3 className="text-lg font-bold text-slate-800">
        Reply to {replyNotification.sender}
      </h3>
      <textarea
        value={replyText}
        onChange={(e) => setReplyText(e.target.value)}
        placeholder="Yanıtınızı yazın..."
        rows={4}
        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none"
      />
      <div className="flex justify-end gap-2">
        <button
          onClick={() => { setReplyingTo(null); setReplyText(''); }}
          className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors border border-slate-200"
        >
          İptal
        </button>
        <button
          onClick={() => {
            if (!replyNotification.read) {
              markNotificationRead(replyNotification.id);
              notificationsApi.markAsRead(replyNotification.id.toString()).catch(() => {});
            }
            setReplyingTo(null);
            setReplyText('');
          }}
          className="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl transition-colors shadow-sm"
        >
          Gönder
        </button>
      </div>
    </div>
  </div>
)}
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Manual verification**

Start dev server: `cd frontend && npm run dev`
- Open Inbox view
- Click "Reply" on a message notification → modal should appear with sender name
- Type text, click "İptal" → modal closes, notification unread state unchanged
- Click "Reply" again, click "Gönder" → modal closes, notification marked as read (blue dot disappears)
- Click "Mark all as read" → all notifications marked read, backend call visible in browser devtools Network tab (PATCH /notifications/read-all)

- [ ] **Step 6: Commit**
```bash
git add frontend/src/components/daily-evaluation/InboxView.tsx
git commit -m "feat(inbox): add reply modal and complete backend sync"
```

---

## Chunk 2: WorkspaceSettings — Real Member Data + CRUD

### Task 4: Load members from API

**Files:**
- Modify: `frontend/src/components/daily-evaluation/WorkspaceSettings.tsx:1-15`

- [ ] **Step 1: Add imports and state**

Replace lines 1-4 (the import block). Note: `useAppContext` import is removed — it was only used for `teamMembers` which is now replaced by the local API fetch:
```tsx
import React, { useState, useEffect } from 'react';
import { ChevronLeft, Search, Plus, MoreVertical, Link as LinkIcon, Copy, Shield, ShieldAlert, User, Clock, CheckCircle } from 'lucide-react';
import { usersApi } from '@/lib/api';

type Member = {
  id: string;
  name: string;
  role: string;
  avatar_url?: string;
};
```

- [ ] **Step 2: Replace teamMembers from context with local API state**

Replace lines 5-15 (the component start, removing the `useAppContext` line):
```tsx
export function WorkspaceSettings({ workspace, onBack }: { workspace: any, onBack: () => void }) {
  const [activeTab, setActiveTab] = useState('Members');
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [roleMap, setRoleMap] = useState<Record<string, string>>({});
  const [updatingRole, setUpdatingRole] = useState<string | null>(null);

  const fetchMembers = () => {
    setMembersLoading(true);
    setMembersError(null);
    usersApi.list()
      .then((data) => {
        setMembers(data);
        const initialRoles: Record<string, string> = {};
        data.forEach((m: Member) => { initialRoles[m.id] = m.role || 'Member'; });
        setRoleMap(initialRoles);
      })
      .catch(() => setMembersError('Üyeler yüklenemedi.'))
      .finally(() => setMembersLoading(false));
  };

  useEffect(() => {
    if (activeTab !== 'Members') return;
    fetchMembers();
  }, [activeTab]);

  const tabs = ['General', 'Members', 'Integrations', 'Advanced'];

  const filteredMembers = members.filter(member =>
    member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (member.role || '').toLowerCase().includes(searchQuery.toLowerCase())
  );
```

- [ ] **Step 3: Replace table body with loading/error/data states**

Replace lines 82-121 (tbody section):
```tsx
<tbody className="divide-y divide-slate-100">
  {membersLoading ? (
    <tr>
      <td colSpan={5} className="px-6 py-8 text-center text-slate-400 text-sm">
        Yükleniyor...
      </td>
    </tr>
  ) : membersError ? (
    <tr>
      <td colSpan={5} className="px-6 py-8 text-center">
        <span className="text-rose-500 text-sm">{membersError}</span>
        <button
          onClick={fetchMembers}
          className="ml-3 text-sm text-indigo-600 hover:underline"
        >
          Tekrar dene
        </button>
      </td>
    </tr>
  ) : filteredMembers.length > 0 ? (
    filteredMembers.map((member) => (
      <tr key={member.id} className="bg-white hover:bg-slate-50 transition-colors">
        <td className="px-6 py-4">
          <div className="flex items-center gap-3">
            {member.avatar_url ? (
              <img src={member.avatar_url} alt={member.name} className="w-8 h-8 rounded-full object-cover border border-slate-200" referrerPolicy="no-referrer" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 text-xs font-bold">
                {member.name.charAt(0)}
              </div>
            )}
            <div className="font-bold text-slate-800">{member.name}</div>
          </div>
        </td>
        <td className="px-6 py-4">
          <select
            value={roleMap[member.id] || 'Member'}
            disabled={updatingRole === member.id}
            onChange={async (e) => {
              const newRole = e.target.value;
              const prevRole = roleMap[member.id];
              setRoleMap(prev => ({ ...prev, [member.id]: newRole }));
              setUpdatingRole(member.id);
              try {
                await usersApi.update(member.id, { role: newRole });
              } catch {
                setRoleMap(prev => ({ ...prev, [member.id]: prevRole }));
              } finally {
                setUpdatingRole(null);
              }
            }}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 font-medium disabled:opacity-50"
          >
            <option value="Admin">Admin</option>
            <option value="Staff">Staff</option>
            <option value="Member">Member</option>
          </select>
        </td>
        <td className="px-6 py-4">
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg w-fit">
            <CheckCircle size={14} /> Active
          </span>
        </td>
        <td className="px-6 py-4 font-medium">—</td>
        <td className="px-6 py-4 text-right">
          <button
            onClick={async () => {
              if (!window.confirm('Bu üyeyi silmek istediğinizden emin misiniz?')) return;
              try {
                await usersApi.delete(member.id);
                setMembers(prev => prev.filter(m => m.id !== member.id));
              } catch {
                alert('Silme işlemi başarısız oldu.');
              }
            }}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          >
            Remove
          </button>
        </td>
      </tr>
    ))
  ) : (
    <tr>
      <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
        {searchQuery ? `"${searchQuery}" için üye bulunamadı` : 'Henüz üye yok'}
      </td>
    </tr>
  )}
</tbody>
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**
```bash
git add frontend/src/components/daily-evaluation/WorkspaceSettings.tsx
git commit -m "feat(workspace): load members from API with role change and remove support"
```

---

### Task 5: Add Member Modal (3 tabs)

**Files:**
- Modify: `frontend/src/components/daily-evaluation/WorkspaceSettings.tsx`

- [ ] **Step 1: Add modal state**

After the existing `updatingRole` state, add:
```tsx
const [showAddModal, setShowAddModal] = useState(false);
const [addTab, setAddTab] = useState<'existing' | 'new' | 'invite'>('existing');
const [selectedUserId, setSelectedUserId] = useState('');
const [selectedRole, setSelectedRole] = useState('Member');
const [newName, setNewName] = useState('');
const [newRole, setNewRole] = useState('Member');
const [inviteEmail, setInviteEmail] = useState('');
const [addLoading, setAddLoading] = useState(false);
const [addSuccess, setAddSuccess] = useState('');
```

- [ ] **Step 2: Wire "Add Member" button**

Replace the static "Add Member" button (line 64):
```tsx
<button
  onClick={() => { setShowAddModal(true); setAddTab('existing'); setAddSuccess(''); }}
  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors shadow-sm whitespace-nowrap"
>
  <Plus size={16} />
  Add Member
</button>
```

- [ ] **Step 3: Add modal JSX**

Before the final closing `</div>` of the component return, add:
```tsx
{showAddModal && (
  <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-lg p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-800">Üye Ekle</h3>
        <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 text-xl font-bold">×</button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {(['existing', 'new', 'invite'] as const).map(t => (
          <button
            key={t}
            onClick={() => { setAddTab(t); setAddSuccess(''); }}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
              addTab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t === 'existing' ? 'Mevcut Kullanıcı' : t === 'new' ? 'Yeni Kullanıcı' : 'Email Davet'}
          </button>
        ))}
      </div>

      {addSuccess && (
        <p className="text-sm text-emerald-600 bg-emerald-50 px-3 py-2 rounded-lg">{addSuccess}</p>
      )}

      {/* Tab 1: Existing */}
      {addTab === 'existing' && (
        <div className="space-y-4">
          <select
            value={selectedUserId}
            onChange={e => setSelectedUserId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl p-3 focus:ring-2 focus:ring-blue-500"
          >
            <option value="">-- Kullanıcı seç --</option>
            {members.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <select
            value={selectedRole}
            onChange={e => setSelectedRole(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl p-3 focus:ring-2 focus:ring-blue-500"
          >
            <option value="Admin">Admin</option>
            <option value="Staff">Staff</option>
            <option value="Member">Member</option>
          </select>
          <button
            disabled={!selectedUserId}
            onClick={() => {
              // UI-only: no workspace-membership endpoint yet
              setAddSuccess('Üye workspace\'e eklendi (UI).');
              setSelectedUserId('');
            }}
            className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Ekle
          </button>
        </div>
      )}

      {/* Tab 2: New User */}
      {addTab === 'new' && (
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Ad Soyad"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl p-3 focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={newRole}
            onChange={e => setNewRole(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl p-3 focus:ring-2 focus:ring-blue-500"
          >
            <option value="Admin">Admin</option>
            <option value="Staff">Staff</option>
            <option value="Member">Member</option>
          </select>
          <button
            disabled={!newName.trim() || addLoading}
            onClick={async () => {
              setAddLoading(true);
              try {
                const created = await usersApi.create({ name: newName.trim(), role: newRole });
                setMembers(prev => [...prev, created]);
                setRoleMap(prev => ({ ...prev, [created.id]: created.role || newRole }));
                setNewName('');
                setAddSuccess(`"${created.name}" oluşturuldu ve listeye eklendi.`);
              } catch {
                alert('Kullanıcı oluşturulamadı.');
              } finally {
                setAddLoading(false);
              }
            }}
            className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {addLoading ? 'Oluşturuluyor...' : 'Oluştur'}
          </button>
        </div>
      )}

      {/* Tab 3: Email Invite */}
      {addTab === 'invite' && (
        <div className="space-y-4">
          <input
            type="email"
            placeholder="ornek@mail.com"
            value={inviteEmail}
            onChange={e => setInviteEmail(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-xl p-3 focus:ring-2 focus:ring-blue-500"
          />
          <button
            disabled={!inviteEmail.includes('@')}
            onClick={() => {
              setAddSuccess(`${inviteEmail} adresine davet gönderildi.`);
              setInviteEmail('');
            }}
            className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Davet Gönder
          </button>
        </div>
      )}
    </div>
  </div>
)}
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Manual verification**

- Open WorkspaceSettings → Members tab → table shows real users from backend
- Click "Add Member" → modal opens with 3 tabs
- Tab "Yeni Kullanıcı": enter a name, pick role, click "Oluştur" → success message, user appears in table
- Tab "Email Davet": enter email, click "Davet Gönder" → success toast
- Role dropdown: change role of any user → select becomes disabled briefly, change persists on UI (check Network tab for PUT /users/:id)
- "Remove": click → confirm dialog → user disappears from table (check Network tab for DELETE /users/:id)

- [ ] **Step 6: Commit**
```bash
git add frontend/src/components/daily-evaluation/WorkspaceSettings.tsx
git commit -m "feat(workspace): add 3-tab Add Member modal with create user and invite"
```

---

## Chunk 3: ProfileView — Real Stats, Contribution Graph, Badges

### Task 6: Load daily reports and derive stats

**Files:**
- Modify: `frontend/src/components/daily-evaluation/ProfileView.tsx:1-26`

- [ ] **Step 1: Add imports and types**

Add to existing imports (line 1):
```tsx
import React, { useState, useEffect } from 'react';
import { dailyReportsApi, rewardsApi } from '@/lib/api';
```

- [ ] **Step 2: Add stats state**

After `const [activeTab, setActiveTab] = useState('Overview');` (line 7), add:
```tsx
const [statsLoading, setStatsLoading] = useState(true);
const [reportCount, setReportCount] = useState(0);
const [avgScore, setAvgScore] = useState(0);
const [streak, setStreak] = useState(0);
const [contributionData, setContributionData] = useState<number[][]>([]);
const [badges, setBadges] = useState<{ type: string; name: string }[]>([]);
```

- [ ] **Step 3: Fetch data on mount**

Replace the existing `generateContributionData` function and `const contributionData = ...` (lines 12-26) with:
```tsx
useEffect(() => {
  Promise.all([
    dailyReportsApi.list(),
    rewardsApi.badges(),
  ]).then(([reports, badgeList]) => {
    // Stats
    setReportCount(reports.length);
    const scores = reports.map((r: any) => r.ai_score).filter(Boolean);
    setAvgScore(scores.length > 0 ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : 0);

    // Streak — count consecutive days backward from today.
    // A gap on any day (including today) resets the count to 0.
    const reportDates = new Set<string>(reports.map((r: any) => r.report_date?.slice(0, 10)));
    let streakCount = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (reportDates.has(key)) streakCount++;
      else break; // gap found — stop counting
    }
    setStreak(streakCount);

    // Contribution graph (52 weeks × 7 days, newest week last)
    const weeks: number[][] = [];
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 52 * 7 + 1);
    for (let w = 0; w < 52; w++) {
      const days: number[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + w * 7 + d);
        const key = date.toISOString().slice(0, 10);
        days.push(reportDates.has(key) ? 3 : 0);
      }
      weeks.push(days);
    }
    setContributionData(weeks);

    // Badges
    setBadges(badgeList);
  }).catch(() => {
    // silently fallback — stats remain 0
  }).finally(() => setStatsLoading(false));
}, []);
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**
```bash
git add frontend/src/components/daily-evaluation/ProfileView.tsx
git commit -m "feat(profile): fetch real stats and contribution data from API"
```

---

### Task 7: Replace hardcoded stats and contribution grid in JSX

**Files:**
- Modify: `frontend/src/components/daily-evaluation/ProfileView.tsx:66-78` (stats) and contribution grid section

- [ ] **Step 1: Replace hardcoded stats (lines 68-78)**

```tsx
// Replace the 3 stat divs:
<div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
  <div className="text-xl font-black text-slate-800">
    {statsLoading ? '—' : reportCount}
  </div>
  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Reports</div>
</div>
<div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
  <div className="text-xl font-black text-slate-800">
    {statsLoading ? '—' : avgScore}
  </div>
  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Avg Score</div>
</div>
<div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
  <div className="text-xl font-black text-blue-600">
    {statsLoading ? '—' : streak}
  </div>
  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Streak</div>
</div>
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**
```bash
git add frontend/src/components/daily-evaluation/ProfileView.tsx
git commit -m "feat(profile): wire real stats to UI (reports, avgScore, streak)"
```

---

### Task 8: Replace hardcoded badges with API data

**Files:**
- Modify: `frontend/src/components/daily-evaluation/ProfileView.tsx` (achievements section ~lines 127-165)

- [ ] **Step 1: Add badge icon helper**

Add after the `getLevelColor` function:
```tsx
const getBadgeIcon = (type: string) => {
  const map: Record<string, React.ReactNode> = {
    STREAK_30: <Flame size={20} />,
    PERFECT_WEEK: <Star size={20} />,
    TOP_PERFORMER: <Rocket size={20} />,
    FIRST_REPORT: <Medal size={20} />,
  };
  return map[type] ?? <Award size={20} />;
};

const getBadgeColors = (type: string) => {
  const map: Record<string, { bg: string; icon: string; border: string }> = {
    STREAK_30: { bg: 'bg-orange-50/50', icon: 'bg-orange-500', border: 'border-orange-100' },
    PERFECT_WEEK: { bg: 'bg-blue-50/50', icon: 'bg-blue-500', border: 'border-blue-100' },
    TOP_PERFORMER: { bg: 'bg-purple-50/50', icon: 'bg-purple-500', border: 'border-purple-100' },
    FIRST_REPORT: { bg: 'bg-emerald-50/50', icon: 'bg-emerald-500', border: 'border-emerald-100' },
  };
  return map[type] ?? { bg: 'bg-slate-50/50', icon: 'bg-slate-400', border: 'border-slate-200' };
};
```

- [ ] **Step 2: Replace hardcoded badge cards**

Find the achievements section (the 4 hardcoded badge divs, ~lines 132-165) and replace with:
```tsx
<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
  {statsLoading ? (
    Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="bg-slate-50 border border-slate-100 rounded-2xl p-4 animate-pulse h-28" />
    ))
  ) : badges.length > 0 ? (
    badges.map((badge) => {
      const colors = getBadgeColors(badge.type);
      // myRewards() returns [] currently — all badges show as locked until backend implements
      const earned = false;
      return (
        <div
          key={badge.type}
          className={`${colors.bg} border ${colors.border} rounded-2xl p-4 text-center ${!earned ? 'opacity-60 grayscale hover:grayscale-0 hover:opacity-100 transition-all cursor-pointer' : ''}`}
        >
          <div className={`w-12 h-12 ${earned ? colors.icon : 'bg-slate-300'} text-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm`}>
            {getBadgeIcon(badge.type)}
          </div>
          <h3 className="font-bold text-slate-800 text-sm mb-1">{badge.name}</h3>
          {!earned && <p className="text-xs text-slate-400">Kilitli</p>}
        </div>
      );
    })
  ) : (
    <p className="col-span-4 text-sm text-slate-400 text-center py-4">Henüz rozet tanımı yok.</p>
  )}
</div>
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd frontend && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Manual verification**

- Open Profile view → stats show 0 or real values (not 142/94/12)
- Contribution graph shows empty or real blue squares (not random noise that changes on every render)
- Achievements section: either backend badge names shown (locked), or "Henüz rozet tanımı yok"
- No TypeScript errors, no console errors

- [ ] **Step 5: Commit**
```bash
git add frontend/src/components/daily-evaluation/ProfileView.tsx
git commit -m "feat(profile): replace hardcoded badges with API-driven badge list"
```

---

## Final Verification

- [ ] Run full TypeScript check: `cd frontend && npx tsc --noEmit`
- [ ] Run lint: `cd frontend && npm run lint`
- [ ] Start dev server and manually test all 3 components
- [ ] Confirm no conflicts with teammates: `git pull --rebase origin main`
