'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  CheckSquare, SmilePlus, Timer, Trophy, Plus,
} from 'lucide-react'
import { MyDayData, MyDayTask } from '@/lib/api'
import { ExpandableCard } from './ExpandableCard'
import { QuickAddTaskModal } from './QuickAddTaskModal'

interface Team { id: string; name: string }

interface MyDaySectionProps {
  data: MyDayData | null
  loading: boolean
  onMoodSubmit: (score: number, note?: string) => Promise<void>
  onTaskAdded?: () => void
  wsPrefix: string
  userId: string
  teamId: string
  teams?: Team[]
}

// ── Helpers ──────────────────────────────────────────────────────────

const MOOD_LABELS: Record<number, { label: string; emoji: string }> = {
  1: { label: 'Çok Kötü', emoji: '😫' },
  2: { label: 'Kötü',     emoji: '😟' },
  3: { label: 'Normal',   emoji: '😐' },
  4: { label: 'İyi',      emoji: '😊' },
  5: { label: 'Çok İyi',  emoji: '🤩' },
}

const PRIORITY_STYLES: Record<string, { dot: string }> = {
  high:   { dot: 'bg-red-500' },
  urgent: { dot: 'bg-red-500' },
  medium: { dot: 'bg-amber-400' },
  low:    { dot: 'bg-slate-400' },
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

function moodColor(score: number | null): string {
  if (score === 5) return '#10b981'
  if (score === 4) return '#22c55e'
  if (score === 3) return '#eab308'
  if (score === 2) return '#f97316'
  if (score === 1) return '#ef4444'
  return '#e2e8f0'
}

// ── Stat Strip ───────────────────────────────────────────────────────

function StatStrip({ data }: { data: MyDayData }) {
  const taskTotal = data.tasks.total + data.tasks.completed
  const taskPct   = taskTotal > 0 ? Math.round((data.tasks.completed / taskTotal) * 100) : 0
  const xpPct     = Math.round((data.xp.total_points % 500) / 500 * 100)
  const sprintPct = data.sprint
    ? Math.round((data.sprint.completed_items / Math.max(data.sprint.total_items, 1)) * 100)
    : null

  const items = [
    {
      icon: '✅',
      label: 'Görevler',
      value: `${data.tasks.completed}/${taskTotal}`,
      valueClass: 'text-blue-700 dark:text-blue-300',
      progress: taskPct,
      barClass: 'bg-blue-500',
    },
    {
      icon: '⏱',
      label: 'Bugün',
      value: formatMinutes(data.time.today_minutes),
      valueClass: data.time.active_entry
        ? 'text-violet-600 dark:text-violet-400 font-mono'
        : 'text-slate-700 dark:text-slate-300',
      progress: null,
      barClass: '',
    },
    {
      icon: data.mood.today ? (data.mood.today_emoji ?? '😐') : '😐',
      label: 'Mood',
      value: data.mood.today ? (MOOD_LABELS[data.mood.today]?.label ?? '—') : '—',
      valueClass: data.mood.today
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-slate-400 dark:text-slate-500',
      progress: null,
      barClass: '',
    },
    {
      icon: '⭐',
      label: 'XP',
      value: `${data.xp.total_points} · Lv.${data.xp.level}`,
      valueClass: 'text-amber-600 dark:text-amber-400',
      progress: xpPct,
      barClass: 'bg-amber-400',
    },
    {
      icon: '🚀',
      label: 'Sprint',
      value: sprintPct !== null ? `%${sprintPct}` : '—',
      valueClass: data.sprint
        ? 'text-cyan-600 dark:text-cyan-400'
        : 'text-slate-400 dark:text-slate-500',
      progress: sprintPct,
      barClass: 'bg-cyan-400',
    },
  ]

  return (
    <div className="flex border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={`flex-1 px-3 py-2.5 relative ${i < items.length - 1 ? 'border-r border-slate-100 dark:border-slate-800' : ''}`}
        >
          <p className="text-[11px] text-slate-400 dark:text-slate-500">{item.icon} {item.label}</p>
          <p className={`text-sm font-bold leading-tight mt-0.5 truncate ${item.valueClass}`}>{item.value}</p>
          {item.progress !== null && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full ${item.barClass} transition-all duration-500`}
                style={{ width: `${item.progress}%` }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── Widget: Görevlerim ───────────────────────────────────────────────

function TasksWidget({
  tasks, wsPrefix, onAddClick,
}: {
  tasks: MyDayData['tasks']
  wsPrefix: string
  onAddClick: () => void
}) {
  const highCount = tasks.mine.filter(t => t.priority === 'high' || t.priority === 'urgent').length
  const isEmpty   = tasks.total === 0

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-xl">
        <CheckSquare size={16} className="text-blue-600 dark:text-blue-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Görevlerim</p>
        {isEmpty ? (
          <p className="text-xs text-indigo-500 dark:text-indigo-400 font-medium">🎉 Temiz!</p>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tasks.total} aktif{highCount > 0 ? ` · ${highCount} acil` : ''}
          </p>
        )}
      </div>
      {/* Split pill button — Git (mavi) + Ekle (yeşil) */}
      <div
        className="shrink-0 flex items-center overflow-hidden rounded-full border border-slate-200 dark:border-slate-700 shadow-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <Link
          href={wsPrefix ? `${wsPrefix}/tasks` : '/workspaces'}
          className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold bg-blue-500 hover:bg-blue-400 text-white transition-colors"
        >
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          Git
        </Link>
        <div className="w-px h-4 bg-white/30" />
        <button
          onClick={(e) => { e.stopPropagation(); onAddClick() }}
          className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold bg-emerald-500 hover:bg-emerald-400 text-white transition-colors"
        >
          <Plus size={9} />
          Ekle
        </button>
      </div>
    </div>
  )

  const expanded = (
    <div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">Görevlerim</h3>
      {tasks.mine.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-3xl mb-2">🎉</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Bugün için atanmış görev yok</p>
          <Link
            href={wsPrefix ? `${wsPrefix}/tasks` : '/workspaces'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
          >
            <Plus size={12} /> Görev oluştur
          </Link>
        </div>
      ) : (
        <div className="space-y-1.5">
          {tasks.mine.map((task: MyDayTask) => {
            const ps = PRIORITY_STYLES[task.priority ?? ''] ?? { dot: 'bg-slate-300' }
            return (
              <Link
                key={task.id}
                href={`${wsPrefix}/tasks`}
                className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors group"
              >
                <div className={`w-2 h-2 rounded-full shrink-0 ${ps.dot}`} />
                <span className="flex-1 text-sm text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-slate-100 leading-snug truncate">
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
    try {
      await onMoodSubmit(score, note || undefined)
    } finally {
      setSubmitting(false)
    }
  }

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-xl">
        <SmilePlus size={16} className="text-green-600 dark:text-green-400" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mood</p>
        {mood.today ? (
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mood.today_emoji} {MOOD_LABELS[mood.today]?.label}
            </p>
            <div className="flex gap-0.5 items-end">
              {mood.week.map((score, i) => (
                <div
                  key={i}
                  style={{
                    width: '5px',
                    height: `${score ? score * 3 : 3}px`,
                    borderRadius: '9999px',
                    background: moodColor(score),
                    opacity: score ? 0.8 : 0.2,
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          // Quick emoji select directly in collapsed view
          <div className="flex gap-1.5 mt-0.5" onClick={(e) => e.stopPropagation()}>
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                disabled={submitting}
                onClick={(e) => { e.stopPropagation(); handleSubmit(score) }}
                title={MOOD_LABELS[score].label}
                className="text-base hover:scale-125 transition-transform disabled:opacity-50 leading-none"
              >
                {MOOD_LABELS[score].emoji}
              </button>
            ))}
          </div>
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
                    background: moodColor(score),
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

function TimerWidget({ time, wsPrefix }: { time: MyDayData['time']; wsPrefix: string }) {
  const [elapsed, setElapsed] = useState('')

  useEffect(() => {
    if (!time.active_entry) return
    const startTime = time.active_entry.start_time
    const tick = () => setElapsed(formatElapsed(startTime))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [time.active_entry?.start_time])

  const timeTrackerHref = wsPrefix ? `${wsPrefix}/time-tracker` : '/workspaces'

  const collapsed = (
    <div className="flex items-center gap-3">
      <div className={`p-2 rounded-xl ${time.active_entry ? 'bg-violet-50 dark:bg-violet-900/30' : 'bg-slate-50 dark:bg-slate-900/30'}`}>
        <Timer size={16} className={time.active_entry ? 'text-violet-600 dark:text-violet-400' : 'text-slate-500 dark:text-slate-400'} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Timer</p>
        {time.active_entry ? (
          <p className="text-xs text-violet-600 dark:text-violet-400 font-mono truncate">{elapsed} · {time.active_entry.task_title}</p>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">Bugün {formatMinutes(time.today_minutes)} çalışıldı</p>
        )}
      </div>
      {time.active_entry ? (
        <div className="w-2 h-2 bg-violet-500 rounded-full animate-pulse shrink-0" />
      ) : (
        <Link
          href={timeTrackerHref}
          onClick={(e) => e.stopPropagation()}
          className="shrink-0 text-[10px] font-semibold px-2 py-1 rounded-full bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 hover:bg-violet-100 dark:hover:bg-violet-900/50 transition-colors"
        >
          Başlat →
        </Link>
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
          <Link
            href={timeTrackerHref}
            className="inline-block text-xs font-semibold px-4 py-2 bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 rounded-full hover:bg-violet-100 dark:hover:bg-violet-900/50 transition-colors"
          >
            Zaman Takibi →
          </Link>
        </div>
      ) : (
        <div className="text-center py-6">
          <p className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-1">
            {formatMinutes(time.today_minutes)}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">bugün çalışıldı</p>
          <Link
            href={timeTrackerHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 bg-violet-600 text-white rounded-full hover:bg-violet-500 transition-colors"
          >
            <Timer size={12} /> Timer Başlat
          </Link>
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
            <div className="bg-amber-400 h-full rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold shrink-0">Lv.{xp.level}</span>
        </div>
      </div>
      {xp.today_points > 0 && (
        <span className="text-xs text-amber-600 dark:text-amber-400 font-bold shrink-0 bg-amber-50 dark:bg-amber-900/30 px-2 py-0.5 rounded-full">+{xp.today_points}</span>
      )}
    </div>
  )

  const expanded = (
    <div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">XP & Seviye</h3>
      <div className="text-center mb-5">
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
            className="bg-gradient-to-r from-amber-400 to-amber-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-[10px] text-center text-slate-400 dark:text-slate-500 mt-1">
          {xp.next_level_points - xp.total_points} XP kaldı → Lv.{xp.level + 1}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-700">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-0.5">Bugün</p>
          <p className="text-lg font-bold text-amber-600 dark:text-amber-400">+{xp.today_points}</p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-700">
          <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-0.5">Rozetler</p>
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
      <div className="h-5 w-32 bg-slate-100 dark:bg-slate-800 rounded-full" />
      <div className="flex border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex-1 h-14 bg-slate-100 dark:bg-slate-800 border-r border-slate-50 dark:border-slate-700 last:border-r-0" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────

export function MyDaySection({ data, loading, onMoodSubmit, onTaskAdded, wsPrefix, teamId, teams = [] }: MyDaySectionProps) {
  const [showAddModal, setShowAddModal] = useState(false)

  const todayStr = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric', month: 'long', weekday: 'short',
  })

  if (loading) return <MyDaySkeleton />
  if (!data) return null

  return (
    <>
      <div className="space-y-3">
        {/* Section header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <h2 className="text-sm font-bold text-indigo-700 dark:text-indigo-400 tracking-tight">Bugün</h2>
            <span className="text-xs text-slate-400 dark:text-slate-500 capitalize">{todayStr}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              + Görev
            </button>
            <Link
              href={wsPrefix ? `${wsPrefix}/time-tracker` : '/workspaces'}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-600 text-slate-500 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
            >
              ⏱ Timer
            </Link>
          </div>
        </div>

        {/* Stat strip */}
        <StatStrip data={data} />

        {/* 2×2 widget grid */}
        <div className="grid grid-cols-2 gap-3">
          <TasksWidget tasks={data.tasks} wsPrefix={wsPrefix} onAddClick={() => setShowAddModal(true)} />
          <MoodWidget mood={data.mood} onMoodSubmit={onMoodSubmit} />
          <TimerWidget time={data.time} wsPrefix={wsPrefix} />
          <XPWidget xp={data.xp} />
        </div>
      </div>

      {/* Quick Add Task Modal */}
      <QuickAddTaskModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        teams={teams}
        defaultTeamId={teamId}
        onSuccess={() => { setShowAddModal(false); onTaskAdded?.() }}
      />
    </>
  )
}
