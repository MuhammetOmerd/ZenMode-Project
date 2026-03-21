'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Calendar, Clock, Plus, CheckCircle2, Circle, Play, Square,
  Edit2, Trash2, Briefcase, Users, Coffee, Loader2, X, Check,
  BarChart3, Flame, Target, TrendingUp, RefreshCw,
} from 'lucide-react'
import { dailyLogsApi } from '@/lib/api'

// ── Types ──────────────────────────────────────────────────────────────

interface DailyLog {
  id: string
  title: string
  project?: string
  start_time?: string
  end_time?: string
  duration_ms: number
  status: 'pending' | 'in-progress' | 'completed'
  log_type: 'work' | 'meeting' | 'break'
  date: string
  user_id: string
  created_at: string
  updated_at: string
}

// ── Config ─────────────────────────────────────────────────────────────

const TYPE_CFG = {
  work: {
    label: 'Çalışma', icon: Briefcase,
    bg: 'bg-blue-100 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800',
    dot: 'bg-blue-500', barColor: '#3b82f6',
  },
  meeting: {
    label: 'Toplantı', icon: Users,
    bg: 'bg-purple-100 dark:bg-purple-900/30',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800',
    dot: 'bg-purple-500', barColor: '#8b5cf6',
  },
  break: {
    label: 'Mola', icon: Coffee,
    bg: 'bg-amber-100 dark:bg-amber-900/30',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
    dot: 'bg-amber-500', barColor: '#f59e0b',
  },
} as const

type LogType = keyof typeof TYPE_CFG

// ── Helpers ────────────────────────────────────────────────────────────

function fmtMs(ms: number): string {
  if (ms < 60_000) return ms > 0 ? '<1dk' : '—'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  if (h === 0) return `${m}dk`
  if (m === 0) return `${h}s`
  return `${h}s ${m}dk`
}

function fmtElapsed(ms: number): string {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${p(h)}:${p(min)}:${p(sec)}` : `${p(min)}:${p(sec)}`
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function todayLabel() {
  return new Date().toLocaleDateString('tr-TR', {
    weekday: 'long', day: 'numeric', month: 'long',
  })
}

// ── Log Card ───────────────────────────────────────────────────────────

function LogCard({
  log, isActive, elapsedMs, onToggle, onStart, onStop, onEdit, onDelete,
}: {
  log: DailyLog
  isActive: boolean
  elapsedMs: number
  onToggle: (id: string) => void
  onStart: (id: string) => void
  onStop: (id: string) => void
  onEdit: (log: DailyLog) => void
  onDelete: (id: string) => void
}) {
  const [confirmDel, setConfirmDel] = useState(false)
  const cfg = TYPE_CFG[log.log_type as LogType] ?? TYPE_CFG.work
  const Icon = cfg.icon
  const duration = isActive ? elapsedMs : log.duration_ms

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={`group relative rounded-2xl border p-4 transition-all duration-200 ${
        log.status === 'completed'
          ? 'bg-slate-50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-700/40 opacity-60'
          : isActive
            ? 'bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-700 shadow-md shadow-indigo-100/60 dark:shadow-indigo-900/20 ring-1 ring-indigo-200 dark:ring-indigo-800'
            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-sm'
      }`}
    >
      {/* Active accent bar */}
      {isActive && (
        <div className="absolute inset-x-0 top-0 h-0.5 rounded-t-2xl bg-gradient-to-r from-indigo-500 to-violet-500" />
      )}

      <div className="flex items-start gap-3">
        {/* Status toggle */}
        <button
          onClick={() => onToggle(log.id)}
          className="mt-0.5 shrink-0 transition-transform hover:scale-110"
        >
          {log.status === 'completed'
            ? <CheckCircle2 size={20} className="text-emerald-500" />
            : <Circle size={20} className="text-slate-300 dark:text-slate-600 hover:text-indigo-500 transition-colors" />
          }
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className={`text-sm font-semibold leading-snug ${
              log.status === 'completed'
                ? 'text-slate-400 dark:text-slate-500 line-through'
                : 'text-slate-900 dark:text-slate-100'
            }`}>
              {log.title}
            </p>

            {/* Duration */}
            <span className={`shrink-0 font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg leading-5 ${
              isActive
                ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300'
                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
            }`}>
              {isActive ? fmtElapsed(duration) : fmtMs(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {/* Type badge */}
            <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.text}`}>
              <Icon size={9} />
              {cfg.label}
            </span>

            {/* Project */}
            {log.project && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                · {log.project}
              </span>
            )}

            {/* Live indicator */}
            {isActive && (
              <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider animate-pulse">
                ● kayıt
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Hover actions */}
      <div className="absolute right-3 bottom-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-150">
        {log.status !== 'completed' && (
          <button
            onClick={() => isActive ? onStop(log.id) : onStart(log.id)}
            title={isActive ? 'Durdur' : 'Başlat'}
            className={`p-1.5 rounded-lg transition-colors ${
              isActive
                ? 'bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-900/50'
                : 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-200 dark:hover:bg-indigo-900/50'
            }`}
          >
            {isActive
              ? <Square size={13} fill="currentColor" />
              : <Play size={13} fill="currentColor" />
            }
          </button>
        )}

        <button
          onClick={() => onEdit(log)}
          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
        >
          <Edit2 size={13} />
        </button>

        {confirmDel ? (
          <button
            onClick={() => onDelete(log.id)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-500 text-white text-[11px] font-bold hover:bg-red-600 transition-colors"
          >
            <Check size={11} /> Sil
          </button>
        ) : (
          <button
            onClick={() => {
              setConfirmDel(true)
              setTimeout(() => setConfirmDel(false), 3000)
            }}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-500 dark:hover:text-red-400 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
    </motion.div>
  )
}

// ── Add / Edit Modal ───────────────────────────────────────────────────

function LogFormModal({
  open, editing, onClose, onSave, saving,
}: {
  open: boolean
  editing: DailyLog | null
  onClose: () => void
  onSave: (data: Partial<DailyLog>) => Promise<void>
  saving: boolean
}) {
  const [title, setTitle]     = useState('')
  const [project, setProject] = useState('')
  const [type, setType]       = useState<LogType>('work')

  useEffect(() => {
    if (open) {
      setTitle(editing?.title ?? '')
      setProject(editing?.project ?? '')
      setType((editing?.log_type as LogType) ?? 'work')
    }
  }, [open, editing])

  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  const submit = () => {
    if (!title.trim()) return
    onSave({ title: title.trim(), project: project.trim() || undefined, log_type: type })
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="bd"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ type: 'spring', damping: 28, stiffness: 380 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 pointer-events-auto overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {editing ? 'Girişi Düzenle' : 'Yeni Giriş Ekle'}
                </h2>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                {/* Title */}
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit() }}
                  placeholder="Ne yaptın? (örn: API entegrasyonu, tasarım review…)"
                  className="w-full text-sm font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 dark:focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-colors"
                />

                {/* Project */}
                <input
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                  placeholder="Proje adı (opsiyonel)"
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 dark:focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-colors"
                />

                {/* Type picker */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Tür</p>
                  <div className="flex gap-2">
                    {(Object.entries(TYPE_CFG) as [LogType, typeof TYPE_CFG[LogType]][]).map(([key, cfg]) => {
                      const Ic = cfg.icon
                      return (
                        <button
                          key={key}
                          onClick={() => setType(key)}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                            type === key
                              ? `${cfg.bg} ${cfg.border} ${cfg.text} shadow-sm`
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <Ic size={12} /> {cfg.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 pb-5 flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={submit}
                  disabled={saving || !title.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-sm shadow-indigo-200 dark:shadow-none"
                >
                  {saving && <Loader2 size={13} className="animate-spin" />}
                  {editing ? 'Kaydet' : 'Ekle'}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

// ── Stats Sidebar ──────────────────────────────────────────────────────

function StatsSidebar({ logs }: { logs: DailyLog[] }) {
  const totalMs   = logs.reduce((s, l) => s + l.duration_ms, 0)
  const completed = logs.filter(l => l.status === 'completed').length
  const donePct   = logs.length > 0 ? Math.round((completed / logs.length) * 100) : 0
  const goalMs    = 8 * 3_600_000 // 8-hour goal

  const byType = (Object.keys(TYPE_CFG) as LogType[]).reduce((acc, k) => {
    acc[k] = logs.filter(l => l.log_type === k).reduce((s, l) => s + l.duration_ms, 0)
    return acc
  }, {} as Record<LogType, number>)

  const productivity = totalMs > 0 ? Math.round((byType.work / totalMs) * 100) : 0
  const goalPct      = Math.min(100, Math.round((totalMs / goalMs) * 100))

  return (
    <div className="space-y-4">
      {/* ── Summary ─────────────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-4">Günlük Özet</h3>

        <div className="space-y-4">
          {/* Total time */}
          <div>
            <div className="flex justify-between items-baseline mb-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock size={10} /> Toplam Süre
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{fmtMs(totalMs)}</span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-indigo-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${goalPct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              />
            </div>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
              8 saatlik hedefin %{goalPct}'i
            </p>
          </div>

          {/* Completion */}
          <div>
            <div className="flex justify-between items-baseline mb-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Target size={10} /> Tamamlanan
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {completed}/{logs.length}
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-emerald-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${donePct}%` }}
                transition={{ duration: 0.7, ease: 'easeOut', delay: 0.1 }}
              />
            </div>
          </div>

          {/* Productivity */}
          <div>
            <div className="flex justify-between items-baseline mb-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Flame size={10} /> Verimlilik
              </span>
              <span className={`text-sm font-bold ${
                productivity >= 70 ? 'text-emerald-600 dark:text-emerald-400'
                : productivity >= 40 ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
              }`}>
                %{productivity}
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${
                  productivity >= 70 ? 'bg-emerald-500'
                  : productivity >= 40 ? 'bg-amber-500'
                  : 'bg-slate-400'
                }`}
                initial={{ width: 0 }}
                animate={{ width: `${productivity}%` }}
                transition={{ duration: 0.7, ease: 'easeOut', delay: 0.2 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Time distribution ─────────────────────────────── */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
        <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-1.5">
          <BarChart3 size={10} /> Zaman Dağılımı
        </h3>

        {totalMs === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 italic text-center py-2">
            Henüz kayıtlı süre yok
          </p>
        ) : (
          <div className="space-y-3">
            {(Object.entries(TYPE_CFG) as [LogType, typeof TYPE_CFG[LogType]][]).map(([key, cfg]) => {
              const ms  = byType[key]
              const pct = totalMs > 0 ? Math.round((ms / totalMs) * 100) : 0
              const Ic  = cfg.icon
              return (
                <div key={key}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
                      {cfg.label}
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{fmtMs(ms)}</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${cfg.dot}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Entry count by type ───────────────────────────── */}
      {logs.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <h3 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <TrendingUp size={10} /> Giriş Sayıları
          </h3>
          <div className="space-y-2">
            {(Object.entries(TYPE_CFG) as [LogType, typeof TYPE_CFG[LogType]][]).map(([key, cfg]) => {
              const count = logs.filter(l => l.log_type === key).length
              if (count === 0) return null
              const Ic = cfg.icon
              return (
                <div key={key} className={`flex items-center justify-between px-3 py-2 rounded-xl ${cfg.bg}`}>
                  <span className={`flex items-center gap-1.5 text-[11px] font-semibold ${cfg.text}`}>
                    <Ic size={11} /> {cfg.label}
                  </span>
                  <span className={`text-xs font-bold ${cfg.text}`}>{count} giriş</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main ───────────────────────────────────────────────────────────────

export function DailyLogView() {
  const [logs, setLogs]           = useState<DailyLog[]>([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingLog, setEditingLog] = useState<DailyLog | null>(null)
  const [saving, setSaving]       = useState(false)

  // ── Timer ──────────────────────────────────────────────
  const [activeId, setActiveId]       = useState<string | null>(null)
  const [timerStartMs, setTimerStartMs] = useState(0)   // epoch ms when timer began (adjusted for past duration)
  const [elapsedMs, setElapsedMs]     = useState(0)

  // ── Load ───────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await dailyLogsApi.list(todayStr())
      setLogs(data)
    } catch {
      setError('Günlük kayıtlar yüklenemedi.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ── Timer tick ─────────────────────────────────────────
  useEffect(() => {
    if (!activeId) return
    const id = setInterval(() => setElapsedMs(Date.now() - timerStartMs), 500)
    return () => clearInterval(id)
  }, [activeId, timerStartMs])

  // ── Handlers ───────────────────────────────────────────
  const handleToggle = async (id: string) => {
    const log = logs.find(l => l.id === id)
    if (!log) return

    if (activeId === id) {
      // stop timer first then mark complete
      await stopTimer(id, true)
      return
    }

    const next = log.status === 'completed' ? 'pending' : 'completed'
    setLogs(prev => prev.map(l => l.id === id ? { ...l, status: next } : l))
    dailyLogsApi.update(id, { status: next }).then(updated =>
      setLogs(prev => prev.map(l => l.id === id ? updated : l))
    ).catch(() => load())
  }

  const handleStart = (id: string) => {
    if (activeId && activeId !== id) return  // stop current first
    const log = logs.find(l => l.id === id)
    if (!log || log.status === 'completed') return

    const start = Date.now() - log.duration_ms
    setActiveId(id)
    setTimerStartMs(start)
    setElapsedMs(log.duration_ms)

    setLogs(prev => prev.map(l => l.id === id ? { ...l, status: 'in-progress' } : l))
    dailyLogsApi.update(id, { status: 'in-progress', start_time: new Date().toISOString() }).catch(() => {})
  }

  const stopTimer = async (id: string, markComplete = false) => {
    if (activeId !== id) return
    const spent = Date.now() - timerStartMs
    setActiveId(null)
    setElapsedMs(0)

    const nextStatus: DailyLog['status'] = markComplete ? 'completed' : 'pending'
    const updates = { duration_ms: spent, end_time: new Date().toISOString(), status: nextStatus }
    setLogs(prev => prev.map(l => l.id === id ? { ...l, duration_ms: spent, status: nextStatus } : l))
    dailyLogsApi.update(id, updates).then(updated =>
      setLogs(prev => prev.map(l => l.id === id ? updated : l))
    ).catch(() => {})
  }

  const handleSave = async (form: Partial<DailyLog>) => {
    setSaving(true)
    try {
      if (editingLog) {
        const updated = await dailyLogsApi.update(editingLog.id, form)
        setLogs(prev => prev.map(l => l.id === editingLog.id ? updated : l))
      } else {
        const created = await dailyLogsApi.create({
          ...form,
          date: todayStr(),
          status: 'pending',
          duration_ms: 0,
        })
        setLogs(prev => [created, ...prev])
      }
      setModalOpen(false)
      setEditingLog(null)
    } catch {
      // no-op; could add toast
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (activeId === id) { setActiveId(null); setElapsedMs(0) }
    setLogs(prev => prev.filter(l => l.id !== id))
    dailyLogsApi.delete(id).catch(() => load())
  }

  const openAdd = () => { setEditingLog(null); setModalOpen(true) }
  const openEdit = (log: DailyLog) => { setEditingLog(log); setModalOpen(true) }

  // ── Render ─────────────────────────────────────────────
  return (
    <div className="h-full flex flex-col lg:flex-row gap-5">

      {/* ── Main panel ─────────────────────────────────────── */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden min-h-0">

        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between shrink-0 bg-gradient-to-r from-indigo-50/80 to-violet-50/60 dark:from-indigo-950/20 dark:to-violet-950/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl border border-indigo-100 dark:border-indigo-800 shadow-sm flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Calendar size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Günlük Log</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{todayLabel()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={load}
              title="Yenile"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700 transition-colors"
            >
              <RefreshCw size={14} />
            </button>
            <button
              onClick={openAdd}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl shadow-sm shadow-indigo-200 dark:shadow-none transition-all active:scale-95"
            >
              <Plus size={15} /> Giriş Ekle
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 size={22} className="animate-spin text-indigo-400" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3">
              <p className="text-sm text-red-500 dark:text-red-400">{error}</p>
              <button
                onClick={load}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:no-underline"
              >
                Tekrar dene
              </button>
            </div>
          ) : logs.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center h-56 gap-3 text-center"
            >
              <div className="text-5xl select-none">📝</div>
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Bugün henüz kayıt yok</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  Toplantı, çalışma, mola — ne yaptıysan buraya ekle
                </p>
              </div>
              <button
                onClick={openAdd}
                className="mt-1 flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                <Plus size={12} /> İlk girişi ekle
              </button>
            </motion.div>
          ) : (
            <AnimatePresence mode="popLayout" initial={false}>
              <div className="space-y-2.5">
                {logs.map(log => (
                  <LogCard
                    key={log.id}
                    log={log}
                    isActive={activeId === log.id}
                    elapsedMs={activeId === log.id ? elapsedMs : log.duration_ms}
                    onToggle={handleToggle}
                    onStart={handleStart}
                    onStop={(id) => stopTimer(id)}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* ── Sidebar ────────────────────────────────────────── */}
      <div className="w-full lg:w-72 xl:w-80 shrink-0 overflow-y-auto">
        <StatsSidebar logs={logs} />
      </div>

      {/* ── Modal ──────────────────────────────────────────── */}
      <LogFormModal
        open={modalOpen}
        editing={editingLog}
        onClose={() => { setModalOpen(false); setEditingLog(null) }}
        onSave={handleSave}
        saving={saving}
      />
    </div>
  )
}
