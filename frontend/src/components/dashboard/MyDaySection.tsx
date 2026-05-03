'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckSquare, SmilePlus, Timer, Trophy, Plus,
  Zap, Calendar, BarChart2, FileText, Rocket,
  ArrowRight, Clock, TrendingUp, Target,
} from 'lucide-react'
import { MyDayData, MyDayTask } from '@/lib/api'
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

function moodBarColor(score: number | null): string {
  if (score === 5) return '#10b981'
  if (score === 4) return '#22c55e'
  if (score === 3) return '#eab308'
  if (score === 2) return '#f97316'
  if (score === 1) return '#ef4444'
  return '#cbd5e1'
}


// ── SVG Progress Ring ────────────────────────────────────────────────

function ProgressRing({ pct, size = 80, stroke = 6, children }: {
  pct: number; size?: number; stroke?: number; children?: React.ReactNode
}) {
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (pct / 100) * circ

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="currentColor"
          className="text-slate-200 dark:text-slate-700"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke="url(#xpGradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
        />
        <defs>
          <linearGradient id="xpGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  )
}

// ── Bento Card: XP & Seviye ──────────────────────────────────────────

function XPCard({ xp }: { xp: MyDayData['xp'] }) {
  const pct = Math.round((xp.total_points % 500) / 500 * 100)

  return (
    <div className="relative overflow-hidden h-full bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200/60 dark:border-amber-800/40 rounded-2xl p-5 flex flex-col items-center justify-center gap-2 group hover:shadow-lg hover:shadow-amber-500/10 transition-all duration-300">
      {/* Decorative glow */}
      <div className="absolute -top-8 -right-8 w-24 h-24 bg-amber-400/20 dark:bg-amber-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />

      <ProgressRing pct={pct} size={88} stroke={7}>
        <div className="text-center">
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 leading-none">{xp.level}</p>
          <p className="text-[8px] font-bold text-amber-500/70 dark:text-amber-500/50 uppercase tracking-widest">seviye</p>
        </div>
      </ProgressRing>

      <div className="text-center relative z-10">
        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{xp.total_points} XP</p>
        <p className="text-[10px] text-slate-500 dark:text-slate-400">
          {xp.next_level_points - xp.total_points} XP → Lv.{xp.level + 1}
        </p>
      </div>

      {xp.today_points > 0 && (
        <motion.span
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', delay: 0.5 }}
          className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 bg-amber-500 text-white rounded-full shadow-sm"
        >
          +{xp.today_points}
        </motion.span>
      )}
    </div>
  )
}

// ── Bento Card: Mood Mini ─────────────────────────────────────────

function MoodMiniCard({ mood, onMoodSubmit }: {
  mood: MyDayData['mood']
  onMoodSubmit: (score: number, note?: string) => Promise<void>
}) {
  const [submitting, setSubmitting] = useState(false)
  const handleSubmit = async (score: number) => {
    setSubmitting(true)
    try { await onMoodSubmit(score) } finally { setSubmitting(false) }
  }
  const moodScores = mood.week.filter((score): score is number => score !== null)
  const avg = moodScores.length > 0
    ? (moodScores.reduce((a, b) => a + b, 0) / moodScores.length).toFixed(1)
    : null

  return (
    <div className="relative overflow-hidden h-full bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/60 dark:border-emerald-800/40 rounded-2xl p-5 flex flex-col items-center justify-center gap-2 group hover:shadow-lg hover:shadow-emerald-500/10 transition-all duration-300">
      <div className="absolute -bottom-6 -left-6 w-20 h-20 bg-emerald-400/20 dark:bg-emerald-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />

      <div className="relative z-10 text-center">
        <div className="flex items-center justify-center gap-1.5 mb-2">
          <SmilePlus size={13} className="text-emerald-600 dark:text-emerald-400" />
          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Mood</p>
        </div>

        {mood.today ? (
          <>
            <p className="text-3xl leading-none">{mood.today_emoji ?? MOOD_LABELS[mood.today]?.emoji ?? '😐'}</p>
            <p className="text-[10px] font-bold text-slate-700 dark:text-slate-200 mt-1">{MOOD_LABELS[mood.today]?.label}</p>
          </>
        ) : (
          <div className="flex justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((score) => (
              <button key={score} disabled={submitting} onClick={() => handleSubmit(score)}
                title={MOOD_LABELS[score].label}
                className="text-lg hover:scale-125 active:scale-95 transition-transform disabled:opacity-50 leading-none"
              >{MOOD_LABELS[score].emoji}</button>
            ))}
          </div>
        )}
      </div>

      {/* 7-day sparkline */}
      <div className="flex items-end justify-center gap-0.5 h-5 relative z-10">
        {mood.week.map((score, i) => (
          <motion.div key={i} initial={{ height: 0 }} animate={{ height: score ? `${score * 4}px` : '2px' }}
            transition={{ duration: 0.4, delay: 0.1 * i }}
            className="w-2 rounded-full"
            style={{ background: moodBarColor(score), opacity: score ? 0.85 : 0.25 }}
          />
        ))}
      </div>
      {avg && <p className="text-[9px] text-emerald-600/70 dark:text-emerald-400/60 font-medium relative z-10">ort: {avg}/5</p>}
    </div>
  )
}

// ── Bento Card: Verimlilik Skoru ─────────────────────────────────────

function ProductivityCard({ tasks, time, mood }: {
  tasks: MyDayData['tasks']; time: MyDayData['time']; mood: MyDayData['mood']
}) {
  if (!tasks || !time || !mood) return null

  const taskScore = Math.min(tasks.completed * 10, 40)
  const timeScore = Math.min(Math.floor(time.today_minutes / 15) * 5, 30)
  const moodScore = mood.today ? mood.today * 6 : 0
  const total = Math.min(taskScore + timeScore + moodScore, 100)

  const getGrade = (s: number) => {
    if (s >= 80) return { letter: 'A', color: 'text-emerald-500' }
    if (s >= 60) return { letter: 'B', color: 'text-blue-500' }
    if (s >= 40) return { letter: 'C', color: 'text-amber-500' }
    if (s >= 20) return { letter: 'D', color: 'text-orange-500' }
    return { letter: '-', color: 'text-slate-400' }
  }
  const grade = getGrade(total)

  return (
    <div className="relative overflow-hidden h-full bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200/60 dark:border-blue-800/40 rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 group hover:shadow-lg hover:shadow-blue-500/10 transition-all duration-300">
      <div className="absolute -top-8 -left-8 w-24 h-24 bg-blue-400/15 dark:bg-blue-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />

      <div className="relative z-10 text-center">
        <div className="flex items-center justify-center gap-1 mb-0.5">
          <TrendingUp size={12} className="text-blue-600 dark:text-blue-400" />
          <p className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">Verimlilik</p>
        </div>
        <p className="text-[7.5px] text-blue-600/60 dark:text-blue-400/60 mb-1 leading-tight tracking-wider">(Görev + Zaman + Mood)</p>

        <p className={`text-3xl font-black leading-none ${grade.color}`}>{grade.letter}</p>
        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-0.5">%{total} Skor</p>
      </div>

      <div className="flex gap-2 text-[9px] font-medium text-slate-400 dark:text-slate-500 relative z-10 mt-1">
        <span className="flex items-center gap-0.5">✅ <span>{tasks.completed}</span></span>
        <span>·</span>
        <span className="flex items-center gap-0.5">⏱ <span>{formatMinutes(time.today_minutes)}</span></span>
      </div>
    </div>
  )
}

// ── Bento Card: Haftalık Zaman ───────────────────────────────────────

function WeeklyTimeCard({ time }: { time: MyDayData['time'] }) {
  if (!time) return null
  
  const days = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
  const weekData = time.week_minutes && time.week_minutes.length === 7 ? time.week_minutes : [0, 0, 0, 0, 0, 0, 0]
  const maxMin = Math.max(...weekData, 1)
  const totalWeek = weekData.reduce((a: number, b: number) => a + b, 0)

  return (
    <div className="relative overflow-hidden h-full bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/40 dark:to-indigo-950/30 border border-violet-200/60 dark:border-violet-800/40 rounded-2xl p-4 flex flex-col items-center justify-center gap-1.5 group hover:shadow-lg hover:shadow-violet-500/10 transition-all duration-300">
      <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-violet-400/20 dark:bg-violet-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />

      <div className="relative z-10 text-center">
        <div className="flex items-center justify-center gap-1.5 mb-1">
          <Clock size={12} className="text-violet-600 dark:text-violet-400" />
          <p className="text-[10px] font-bold text-violet-700 dark:text-violet-400 uppercase tracking-wider">Haftalık Süre</p>
        </div>
        <p className="text-xl font-black text-slate-700 dark:text-slate-200 leading-none">{formatMinutes(totalWeek)}</p>
        <p className="text-[8px] text-slate-400 dark:text-slate-500 mt-0.5">toplam</p>
      </div>

      <div className="flex items-end justify-center gap-1 h-7 relative z-10">
        {weekData.map((min: number, i: number) => (
          <motion.div key={i}
            initial={{ height: 0 }}
            animate={{ height: min > 0 ? `${Math.max((min / maxMin) * 20, 3)}px` : '2px' }}
            transition={{ duration: 0.4, delay: 0.08 * i }}
            className="w-2 rounded-full bg-gradient-to-t from-violet-500 to-purple-400"
            style={{ opacity: min > 0 ? 0.85 : 0.2 }}
          />
        ))}
      </div>
      <div className="flex gap-0.5 relative z-10">
        {days.map(d => <span key={d} className="text-[7px] w-2 text-center text-slate-400 dark:text-slate-500">{d[0]}</span>)}
      </div>
    </div>
  )
}

// ── Bento Card: Görevlerim ───────────────────────────────────────────

function TasksCard({ tasks, wsPrefix, onAddClick }: {
  tasks: MyDayData['tasks']
  wsPrefix: string
  onAddClick: () => void
}) {
  const taskTotal = tasks.total + tasks.completed
  const pct = taskTotal > 0 ? Math.round((tasks.completed / taskTotal) * 100) : 0
  const highCount = tasks.mine.filter(t => t.priority === 'high' || t.priority === 'urgent').length

  return (
    <div className="relative overflow-hidden h-full bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col group hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
            <CheckSquare size={14} className="text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Görevlerim</p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500">
              {tasks.total} aktif{highCount > 0 ? ` · ${highCount} acil` : ''}
            </p>
          </div>
        </div>
        <div className="flex gap-1">
          <Link
            href={wsPrefix ? `${wsPrefix}/tasks` : '/workspaces'}
            className="text-[9px] font-bold px-2 py-1 bg-blue-500 hover:bg-blue-400 text-white rounded-full transition-colors"
          >
            Git →
          </Link>
          <button
            onClick={onAddClick}
            className="text-[9px] font-bold px-2 py-1 bg-emerald-500 hover:bg-emerald-400 text-white rounded-full transition-colors"
          >
            <Plus size={9} className="inline" /> Ekle
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-3">
        <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-1">
          <span>{tasks.completed}/{taskTotal} tamamlandı</span>
          <span className="font-bold text-blue-600 dark:text-blue-400">%{pct}</span>
        </div>
        <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.2 }}
          />
        </div>
      </div>

      {/* Task list */}
      <div className="flex-1 min-h-0">
        {tasks.mine.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-lg mb-1">🎉</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">Temiz! Tüm görevler tamamlandı.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {tasks.mine.slice(0, 3).map((task: MyDayTask) => {
              const ps = PRIORITY_STYLES[task.priority ?? ''] ?? { dot: 'bg-slate-300' }
              return (
                <Link
                  key={task.id}
                  href={`${wsPrefix}/tasks`}
                  className="flex items-center gap-2.5 py-1.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors group/task"
                >
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${ps.dot}`} />
                  <span className="flex-1 text-xs text-slate-600 dark:text-slate-300 truncate group-hover/task:text-slate-900 dark:group-hover/task:text-slate-100 transition-colors">
                    {task.title}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500 rounded-full shrink-0">
                    {task.column_title}
                  </span>
                </Link>
              )
            })}
            {tasks.mine.length > 3 && (
              <p className="text-[10px] text-center text-slate-400 dark:text-slate-500 pt-1">
                +{tasks.mine.length - 3} görev daha
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Bento Card: Timer (Compact) ──────────────────────────────────────

function TimerCard({ time, wsPrefix }: { time: MyDayData['time']; wsPrefix: string }) {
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

  return (
    <div className="relative overflow-hidden h-full bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/40 dark:to-purple-950/30 border border-violet-200/60 dark:border-violet-800/40 rounded-2xl p-5 flex flex-col items-center justify-center gap-2 group hover:shadow-lg hover:shadow-violet-500/10 transition-all duration-300">
      <div className="absolute -top-6 -right-6 w-20 h-20 bg-violet-400/20 dark:bg-violet-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />

      <div className="relative z-10 text-center">
        <div className="flex items-center justify-center gap-1.5 mb-2">
          <Timer size={13} className="text-violet-600 dark:text-violet-400" />
          <p className="text-[10px] font-bold text-violet-700 dark:text-violet-400 uppercase tracking-wider">Zaman</p>
        </div>

        {time.active_entry ? (
          <>
            <div className="flex items-center justify-center gap-1.5 mb-1">
              <div className="w-1.5 h-1.5 bg-violet-500 rounded-full animate-pulse" />
              <p className="text-xl font-mono font-black text-violet-700 dark:text-violet-300 tabular-nums">{elapsed}</p>
            </div>
            <p className="text-[9px] text-slate-500 dark:text-slate-400 truncate max-w-[100px] mx-auto">{time.active_entry.task_title}</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">
              {formatMinutes(time.today_minutes)}
            </p>
            <p className="text-[9px] text-slate-400 dark:text-slate-500">bugün çalışıldı</p>
          </>
        )}
      </div>

      <Link
        href={timeTrackerHref}
        className="relative z-10 flex items-center justify-center gap-1 w-full py-1.5 text-[9px] font-bold bg-violet-600/10 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-lg hover:bg-violet-600/20 dark:hover:bg-violet-500/20 transition-colors"
      >
        {time.active_entry ? <>Takip Et <ArrowRight size={9} /></> : <>Timer Başlat <Clock size={9} /></>}
      </Link>
    </div>
  )
}

// ── Bento Card: Sprint / Hızlı Erişim ───────────────────────────────

function SprintOrQuickAccess({ sprint, wsPrefix, onAddClick }: {
  sprint: MyDayData['sprint'] | null
  wsPrefix: string
  onAddClick?: () => void
}) {
  if (sprint) {
    const pct = Math.round((sprint.completed_items / Math.max(sprint.total_items, 1)) * 100)
    return (
      <div className="relative overflow-hidden h-full bg-gradient-to-br from-cyan-50 to-sky-50 dark:from-cyan-950/40 dark:to-sky-950/30 border border-cyan-200/60 dark:border-cyan-800/40 rounded-2xl p-5 flex flex-col justify-between group hover:shadow-lg hover:shadow-cyan-500/10 transition-all duration-300">
        <div className="absolute -bottom-8 -right-8 w-24 h-24 bg-cyan-400/15 dark:bg-cyan-500/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <Rocket size={14} className="text-cyan-600 dark:text-cyan-400" />
            <p className="text-xs font-bold text-cyan-700 dark:text-cyan-400 uppercase tracking-wider">Sprint</p>
          </div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{sprint.name}</p>
          <div className="mt-2">
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-1">
              <span>{sprint.completed_items}/{sprint.total_items}</span>
              <span className="font-bold text-cyan-600 dark:text-cyan-400">%{pct}</span>
            </div>
            <div className="h-1.5 bg-white/60 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, delay: 0.4 }}
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2">{sprint.days_left} gün kaldı</p>
        </div>
      </div>
    )
  }

  // Quick access — ACTION shortcuts (not navigation)
  const actions = [
    { key: 'task', icon: Plus, label: 'Görev Ekle', color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/30', border: 'hover:border-blue-200 dark:hover:border-blue-700' },
    { key: 'timer', icon: Clock, label: 'Timer Başlat', color: 'text-violet-500', bg: 'bg-violet-50 dark:bg-violet-900/30', border: 'hover:border-violet-200 dark:hover:border-violet-700' },
    { key: 'mood', icon: SmilePlus, label: 'Mood Kaydet', color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-900/30', border: 'hover:border-emerald-200 dark:hover:border-emerald-700' },
    { key: 'log', icon: FileText, label: 'Log Ekle', color: 'text-cyan-500', bg: 'bg-cyan-50 dark:bg-cyan-900/30', border: 'hover:border-cyan-200 dark:hover:border-cyan-700' },
    { key: 'sprint', icon: Rocket, label: 'Sprint Oluştur', color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/30', border: 'hover:border-orange-200 dark:hover:border-orange-700' },
    { key: 'note', icon: FileText, label: 'Toplantı Notu', color: 'text-rose-500', bg: 'bg-rose-50 dark:bg-rose-900/30', border: 'hover:border-rose-200 dark:hover:border-rose-700' },
  ]

  const handleAction = (key: string) => {
    switch (key) {
      case 'task': onAddClick?.(); break
      case 'timer': window.location.href = wsPrefix ? `${wsPrefix}/time-tracker` : '/workspaces'; break
      case 'mood': {
        const moodEl = document.querySelector('[title="Normal"]') as HTMLElement
        moodEl?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        moodEl?.focus()
        break
      }
      case 'log': window.location.href = wsPrefix ? `${wsPrefix}/tasks` : '/tasks'; break
      case 'sprint': window.location.href = wsPrefix ? `${wsPrefix}/sprints` : '/workspaces'; break
      case 'note': window.location.href = wsPrefix ? `${wsPrefix}/files` : '/workspaces'; break
    }
  }

  return (
    <div className="h-full bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col group hover:shadow-lg hover:shadow-slate-500/5 transition-all duration-300">
      <div className="flex items-center gap-2 mb-3">
        <Zap size={14} className="text-slate-500 dark:text-slate-400" />
        <p className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Hızlı Aksiyonlar</p>
      </div>
      <div className="grid grid-cols-3 gap-2 flex-1">
        {actions.map(({ key, icon: Icon, label, color, bg, border }) => (
          <button
            key={key}
            onClick={() => handleAction(key)}
            className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl border border-transparent ${border} hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-all group/item cursor-pointer active:scale-95`}
          >
            <div className={`p-2.5 ${bg} rounded-xl group-hover/item:scale-110 transition-transform`}>
              <Icon size={16} className={color} />
            </div>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 group-hover/item:text-slate-700 dark:group-hover/item:text-slate-200 transition-colors">
              {label}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Skeleton ─────────────────────────────────────────────────────────

function MyDaySkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-5 w-32 bg-slate-100 dark:bg-slate-800 rounded-full" />
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-3 h-48 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
        <div className="col-span-3 h-48 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
        <div className="col-span-6 h-48 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
        <div className="col-span-12 h-24 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
      </div>
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────

export function MyDaySection({ data, loading, onMoodSubmit, onTaskAdded, wsPrefix, teamId, teams = [] }: MyDaySectionProps) {
  const [showAddModal, setShowAddModal] = useState(false)

  if (loading) return <MyDaySkeleton />
  if (!data) return null

  return (
    <>
      <div className="space-y-3">
        {/* Bento Grid */}
        <div className="grid grid-cols-12 gap-4">
          {/* Row 1: 4 compact metric cards — sabit küçük yükseklik */}
          <div className="col-span-6 sm:col-span-3 h-36">
            <XPCard xp={data.xp} />
          </div>
          <div className="col-span-6 sm:col-span-3 h-36">
            <MoodMiniCard mood={data.mood} onMoodSubmit={onMoodSubmit} />
          </div>
          <div className="col-span-6 sm:col-span-3 h-36">
            <ProductivityCard tasks={data.tasks} time={data.time} mood={data.mood} />
          </div>
          <div className="col-span-6 sm:col-span-3 h-36">
            <WeeklyTimeCard time={data.time} />
          </div>
          {/* Row 2: Görevler(6) + Hızlı Aksiyonlar(6) */}
          <div className="col-span-12 sm:col-span-6">
            <TasksCard tasks={data.tasks} wsPrefix={wsPrefix} onAddClick={() => setShowAddModal(true)} />
          </div>
          <div className="col-span-12 sm:col-span-6">
            <SprintOrQuickAccess sprint={data.sprint} wsPrefix={wsPrefix} onAddClick={() => setShowAddModal(true)} />
          </div>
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
