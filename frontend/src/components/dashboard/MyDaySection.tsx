'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  CheckSquare, SmilePlus, Timer, Zap, Trophy,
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
          className={`flex-1 min-w-[100px] px-3 py-2 rounded-xl border ${stat.color}`}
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
          {tasks.total} aktif görev{highCount > 0 && ` · ${highCount} yüksek öncelikli`}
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
            const ps = PRIORITY_STYLES[task.priority ?? ''] ?? { dot: 'bg-slate-300' }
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
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Mood Check-in</p>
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
                    width: '6px',
                    height: `${score ? score * 3 : 4}px`,
                    borderRadius: '9999px',
                    background: moodColor(score),
                    opacity: score ? 0.8 : 0.2,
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

function TimerWidget({ time }: { time: MyDayData['time'] }) {
  const [elapsed, setElapsed] = useState('')

  useEffect(() => {
    if (!time.active_entry) return
    const startTime = time.active_entry.start_time
    const tick = () => setElapsed(formatElapsed(startTime))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [time.active_entry?.start_time])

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
      <div className="flex items-center gap-2">
        <Zap size={13} className="text-slate-400 dark:text-slate-500" />
        <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Bugün</h2>
      </div>
      <StatBar data={data} />
      <div className="grid grid-cols-2 gap-3">
        <TasksWidget tasks={data.tasks} wsPrefix={wsPrefix} />
        <MoodWidget mood={data.mood} onMoodSubmit={onMoodSubmit} />
        <TimerWidget time={data.time} />
        <XPWidget xp={data.xp} />
      </div>
    </div>
  )
}
