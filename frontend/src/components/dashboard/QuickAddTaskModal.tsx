'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ChevronDown, Loader2, CheckSquare, AlertCircle } from 'lucide-react'
import { tasksApi, columnsApi } from '@/lib/api'

interface Team {
  id: string
  name: string
}

interface Column {
  id: string
  title: string
  position?: number
}

interface QuickAddTaskModalProps {
  open: boolean
  onClose: () => void
  teams: Team[]
  defaultTeamId?: string
  onSuccess?: () => void
}

const PRIORITY_OPTIONS = [
  { value: 'urgent', label: 'Acil',    emoji: '🔴', bg: 'bg-red-50 dark:bg-red-900/20',    border: 'border-red-300 dark:border-red-700',    text: 'text-red-600 dark:text-red-400'    },
  { value: 'high',   label: 'Yüksek',  emoji: '🟠', bg: 'bg-orange-50 dark:bg-orange-900/20', border: 'border-orange-300 dark:border-orange-700', text: 'text-orange-600 dark:text-orange-400' },
  { value: 'medium', label: 'Orta',    emoji: '🟡', bg: 'bg-amber-50 dark:bg-amber-900/20',  border: 'border-amber-300 dark:border-amber-700',  text: 'text-amber-600 dark:text-amber-400'  },
  { value: 'low',    label: 'Düşük',   emoji: '🔵', bg: 'bg-blue-50 dark:bg-blue-900/20',    border: 'border-blue-300 dark:border-blue-700',    text: 'text-blue-600 dark:text-blue-400'    },
]

const WS_COLORS = ['#3b82f6','#8b5cf6','#10b981','#f59e0b','#f43f5e','#06b6d4','#6366f1']
function djb2(str: string): number {
  let hash = 5381
  for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
  return Math.abs(hash)
}
function wsColor(name: string) { return WS_COLORS[djb2(name) % WS_COLORS.length] }

export function QuickAddTaskModal({
  open, onClose, teams, defaultTeamId, onSuccess,
}: QuickAddTaskModalProps) {
  const [selectedTeamId, setSelectedTeamId] = useState(defaultTeamId || teams[0]?.id || '')
  const [columns, setColumns]               = useState<Column[]>([])
  const [colLoading, setColLoading]         = useState(false)
  const [selectedColId, setSelectedColId]   = useState('')
  const [title, setTitle]                   = useState('')
  const [description, setDescription]       = useState('')
  const [priority, setPriority]             = useState('medium')
  const [submitting, setSubmitting]         = useState(false)
  const [error, setError]                   = useState('')
  const [success, setSuccess]               = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  // Focus title when opens
  useEffect(() => {
    if (open) {
      setTitle('')
      setDescription('')
      setPriority('medium')
      setError('')
      setSuccess(false)
      setSelectedTeamId(defaultTeamId || teams[0]?.id || '')
      setTimeout(() => titleRef.current?.focus(), 150)
    }
  }, [open])

  // Load columns when team changes
  useEffect(() => {
    if (!selectedTeamId) return
    setColLoading(true)
    setSelectedColId('')
    columnsApi.list(selectedTeamId)
      .then((cols: Column[]) => {
        setColumns(cols || [])
        if (cols?.length) setSelectedColId(cols[0].id)
      })
      .catch(() => setColumns([]))
      .finally(() => setColLoading(false))
  }, [selectedTeamId])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  const selectedTeam = teams.find(t => t.id === selectedTeamId)

  const handleSubmit = async () => {
    if (!title.trim()) { setError('Görev başlığı gerekli'); return }
    if (!selectedTeamId) { setError('Workspace seç'); return }
    setError('')
    setSubmitting(true)
    try {
      await tasksApi.create({
        title: title.trim(),
        description: description.trim() || undefined,
        column_id: selectedColId || undefined,
        priority,
      }, selectedTeamId)
      setSuccess(true)
      setTimeout(() => {
        onSuccess?.()
        onClose()
      }, 800)
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Görev oluşturulamadı')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', damping: 28, stiffness: 380 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 pointer-events-auto overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
                    <CheckSquare size={14} className="text-white" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Yeni Görev</h2>
                </div>
                <button
                  onClick={onClose}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                {/* Title */}
                <div>
                  <input
                    ref={titleRef}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) handleSubmit() }}
                    placeholder="Görev başlığı yazın..."
                    className="w-full text-sm font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 dark:focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-colors"
                  />
                </div>

                {/* Description */}
                <div>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Açıklama ekle (isteğe bağlı)..."
                    rows={2}
                    className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 dark:focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-colors resize-none"
                  />
                </div>

                {/* Workspace selector */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Workspace</p>
                  <div className="flex gap-2 flex-wrap">
                    {teams.map((team) => {
                      const color = wsColor(team.name)
                      const active = team.id === selectedTeamId
                      return (
                        <button
                          key={team.id}
                          onClick={() => setSelectedTeamId(team.id)}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                            active
                              ? 'border-transparent text-white shadow-sm'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                          style={active ? { background: color } : {}}
                        >
                          <span
                            className="w-4 h-4 rounded-md flex items-center justify-center text-[9px] font-black text-white shrink-0"
                            style={{ background: active ? 'rgba(255,255,255,0.25)' : color }}
                          >
                            {team.name.substring(0, 2).toUpperCase()}
                          </span>
                          {team.name}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Column selector */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Sütun</p>
                  {colLoading ? (
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Loader2 size={12} className="animate-spin" /> Yükleniyor...
                    </div>
                  ) : columns.length > 0 ? (
                    <div className="flex gap-1.5 flex-wrap">
                      {columns.map((col) => (
                        <button
                          key={col.id}
                          onClick={() => setSelectedColId(col.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                            selectedColId === col.id
                              ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-indigo-300 dark:hover:border-indigo-600 hover:text-indigo-600 dark:hover:text-indigo-400'
                          }`}
                        >
                          {col.title}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-slate-500 italic">Workspace seçince sütunlar yüklenir</p>
                  )}
                </div>

                {/* Priority selector */}
                <div>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Öncelik</p>
                  <div className="flex gap-1.5">
                    {PRIORITY_OPTIONS.map((p) => (
                      <button
                        key={p.value}
                        onClick={() => setPriority(p.value)}
                        className={`flex-1 flex flex-col items-center gap-0.5 py-2 px-1 rounded-xl border text-[10px] font-semibold transition-all ${
                          priority === p.value
                            ? `${p.bg} ${p.border} ${p.text} shadow-sm`
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-base leading-none">{p.emoji}</span>
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-xl border border-red-200 dark:border-red-800">
                    <AlertCircle size={12} />
                    {error}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 pb-5 flex items-center gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={submitting || success || !title.trim()}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2 ${
                    success
                      ? 'bg-emerald-500'
                      : 'bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm shadow-indigo-200 dark:shadow-none'
                  }`}
                >
                  {submitting ? (
                    <><Loader2 size={14} className="animate-spin" /> Oluşturuluyor...</>
                  ) : success ? (
                    <>✓ Oluşturuldu!</>
                  ) : (
                    <>Görev Oluştur</>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
