'use client'

import { useState, useRef, useEffect } from 'react'
import { sprintsApi } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useToast } from '@/components/shared/Toast'
import { usePagePresence } from '@/hooks/useWebSocket'
import {
    GitBranch, Plus, Calendar, Target, TrendingUp,
    Trash2, X, Brain, Play, CheckCircle,
    Loader2, AlertTriangle, BarChart2, Clock,
    Pencil, Check, ArrowRight, Search, ChevronDown,
    Trophy, SlidersHorizontal, TrendingDown, Minus,
} from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────

interface Sprint {
    id: string
    name: string
    goal: string
    start_date: string
    end_date: string
    status: 'planning' | 'active' | 'completed'
    team_id?: string
    total_points?: number
    completed_points?: number
    items_count?: number
    progress?: number
    items?: BacklogItem[]
}

interface BacklogItem {
    id: string
    title: string
    description: string
    story_points: number | null
    priority: 'urgent' | 'high' | 'medium' | 'low'
    sprint_id: string | null
    assignee_id: string | null
    labels: string[]
    column: string
}

interface Estimation {
    estimated_points: number
    confidence: number
    reasoning: string
    alternatives: number[]
}

interface VelocityData {
    average_velocity: number
    sprints: { sprint_name: string; completed_points: number; sprint_id: string }[]
    trend: string
}

// ── Constants ─────────────────────────────────────────────────────

const COLUMNS = [
    { id: 'backlog',     label: 'Backlog',      color: 'bg-slate-400'   },
    { id: 'todo',        label: 'Yapılacak',    color: 'bg-blue-500'    },
    { id: 'in_progress', label: 'Devam Eden',   color: 'bg-amber-500'   },
    { id: 'in_review',   label: 'İnceleme',     color: 'bg-purple-500'  },
    { id: 'done',        label: 'Tamamlandı',   color: 'bg-emerald-500' },
]

const SP_OPTIONS = [1, 2, 3, 5, 8, 13, 21]

const PRIORITY_CFG = {
    urgent: { label: 'Acil',    bg: 'bg-red-50',    text: 'text-red-700',    borderL: 'border-l-red-500'    },
    high:   { label: 'Yüksek',  bg: 'bg-orange-50', text: 'text-orange-700', borderL: 'border-l-orange-400' },
    medium: { label: 'Orta',    bg: 'bg-blue-50',   text: 'text-blue-700',   borderL: 'border-l-blue-400'   },
    low:    { label: 'Düşük',   bg: 'bg-slate-50',  text: 'text-slate-500',  borderL: 'border-l-slate-200'  },
} as const

// ── Helpers ───────────────────────────────────────────────────────

const fmt = (d: string) => {
    if (!d) return ''
    return new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

const daysLeft = (end: string) =>
    Math.ceil((new Date(end).getTime() - Date.now()) / 86_400_000)

// ── Component ─────────────────────────────────────────────────────

export default function SprintsPage() {
    const { showToast } = useToast()
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id || ''

    usePagePresence('/sprints')

    // ── Data ──────────────────────────────────────────────────────
    const [sprints,  setSprints]  = useState<Sprint[]>([])
    const [selected, setSelected] = useState<Sprint | null>(null)
    const [items,    setItems]    = useState<BacklogItem[]>([])
    const [velocity, setVelocity] = useState<VelocityData | null>(null)
    const [loading,  setLoading]  = useState(true)
    const [itemLoading, setItemLoading] = useState(false)

    // ── UI ────────────────────────────────────────────────────────
    const [showNewSprint,  setShowNewSprint]  = useState(false)
    const [showNewItem,    setShowNewItem]    = useState(false)
    const [estimation,     setEstimation]     = useState<Estimation | null>(null)
    const [estimating,     setEstimating]     = useState(false)
    const [statusLoading,  setStatusLoading]  = useState(false)
    const [editingItemId,  setEditingItemId]  = useState<string | null>(null)
    const [confirmDelSprint, setConfirmDelSprint] = useState(false)
    const [confirmDelItem,   setConfirmDelItem]   = useState<string | null>(null)
    const [pendingMoves,   setPendingMoves]   = useState<Record<string, string>>({})

    // ── Sidebar collapse ──────────────────────────────────────────
    const [sidebarPinned,  setSidebarPinned]  = useState(true)
    const [sidebarHovering,setSidebarHovering]= useState(false)

    // ── Search / filter / detail ───────────────────────────────────
    const [search,             setSearch]             = useState('')
    const [filterPriority,     setFilterPriority]     = useState<string | null>(null)
    const [detailItem,         setDetailItem]         = useState<BacklogItem | null>(null)
    const [quickMoveId,        setQuickMoveId]        = useState<string | null>(null)
    const [showCompletionModal,setShowCompletionModal]= useState(false)

    // ── Forms ─────────────────────────────────────────────────────
    const [newSprint, setNewSprint] = useState({ name: '', goal: '', start_date: '', end_date: '' })
    const [newItem,   setNewItem]   = useState({ title: '', description: '', story_points: 3, priority: 'medium', column: 'todo' })
    const [editForm,  setEditForm]  = useState<{ title: string; story_points: number; priority: BacklogItem['priority'] }>({ title: '', story_points: 3, priority: 'medium' })

    // ── Drag ──────────────────────────────────────────────────────
    const [draggingId,  setDraggingId]  = useState<string | null>(null)
    const [dragOverCol, setDragOverCol] = useState<string | null>(null)
    const [dragPos,     setDragPos]     = useState({ x: 0, y: 0 })
    const dragRef   = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; live: boolean } | null>(null)
    const colRefs   = useRef<Record<string, HTMLDivElement | null>>({})

    // ── Effects ───────────────────────────────────────────────────
    useEffect(() => { load() }, [teamId])

    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return
            if (showNewItem) { setShowNewItem(false); setEstimation(null) }
            else if (showNewSprint) setShowNewSprint(false)
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, [showNewItem, showNewSprint])

    // Sprint seçilince sidebar'ı otomatik kapat
    useEffect(() => {
        if (selected) setSidebarPinned(false)
    }, [selected?.id])

    // auto-cancel delete confirm
    useEffect(() => {
        if (!confirmDelSprint) return
        const t = setTimeout(() => setConfirmDelSprint(false), 3000)
        return () => clearTimeout(t)
    }, [confirmDelSprint])

    useEffect(() => {
        if (!confirmDelItem) return
        const t = setTimeout(() => setConfirmDelItem(null), 3000)
        return () => clearTimeout(t)
    }, [confirmDelItem])

    // ── Data Loaders ──────────────────────────────────────────────
    const load = async () => {
        setLoading(true)
        try {
            const [list, vel] = await Promise.all([
                sprintsApi.list(teamId || undefined),
                sprintsApi.velocity(teamId || undefined),
            ])
            setSprints(list)
            setVelocity(vel)
            const pick = list.find((s: Sprint) => s.status === 'active') || list[0]
            if (pick) await loadDetail(pick)
        } catch {
            showToast('Veriler yüklenemedi', 'error')
        } finally {
            setLoading(false)
        }
    }

    const loadDetail = async (sprint: Sprint) => {
        setItemLoading(true)
        try {
            const detail = await sprintsApi.getById(sprint.id)
            setSelected(detail)
            setItems(detail.items || [])
        } catch {
            showToast('Sprint yüklenemedi', 'error')
        } finally {
            setItemLoading(false)
        }
    }

    // ── Handlers ──────────────────────────────────────────────────
    const handleCreateSprint = async () => {
        if (!newSprint.name.trim() || !newSprint.start_date || !newSprint.end_date) {
            showToast('Ad ve tarihler zorunlu', 'error'); return
        }
        try {
            const created = await sprintsApi.create({ ...newSprint, team_id: teamId || undefined })
            setShowNewSprint(false)
            setNewSprint({ name: '', goal: '', start_date: '', end_date: '' })
            showToast(`"${created.name}" oluşturuldu`, 'success')
            const updated = await sprintsApi.list(teamId || undefined)
            setSprints(updated)
            await loadDetail(created)
        } catch {
            showToast('Sprint oluşturulamadı', 'error')
        }
    }

    const handleCreateItem = async () => {
        if (!newItem.title.trim() || !selected) return
        try {
            await sprintsApi.createBacklogItem({
                ...newItem,
                sprint_id: selected.id as any,
                team_id: teamId || undefined,
            } as any)
            setShowNewItem(false)
            setEstimation(null)
            setNewItem({ title: '', description: '', story_points: 3, priority: 'medium', column: 'todo' })
            showToast('Görev eklendi', 'success')
            await loadDetail(selected)
        } catch {
            showToast('Görev eklenemedi', 'error')
        }
    }

    const handleMoveItem = async (itemId: string, column: string) => {
        const item = displayedItems.find(i => i.id === itemId)
        if (!item || item.column === column) return
        setPendingMoves(p => ({ ...p, [itemId]: column }))
        try {
            await sprintsApi.moveBacklogItem(itemId, column)
            setItems(prev => {
                const next = prev.map(i => i.id === itemId ? { ...i, column } : i)
                if (selected) {
                    const total = next.reduce((s, i) => s + (i.story_points || 0), 0)
                    const done  = next.filter(i => i.column === 'done').reduce((s, i) => s + (i.story_points || 0), 0)
                    setSelected(s => s ? { ...s, completed_points: done, total_points: total, progress: total ? Math.round(done / total * 100) : 0 } : s)
                }
                return next
            })
            setPendingMoves(p => { const m = { ...p }; delete m[itemId]; return m })
        } catch {
            setPendingMoves(p => { const m = { ...p }; delete m[itemId]; return m })
            showToast('Taşıma başarısız', 'error')
        }
    }

    const handleDeleteItem = async (itemId: string) => {
        if (confirmDelItem !== itemId) { setConfirmDelItem(itemId); return }
        try {
            await sprintsApi.deleteBacklogItem(itemId)
            setItems(prev => prev.filter(i => i.id !== itemId))
            setConfirmDelItem(null)
            showToast('Görev silindi', 'success')
            if (selected) await loadDetail(selected)
        } catch {
            showToast('Silme başarısız', 'error')
        }
    }

    const handleSaveEdit = async (itemId: string) => {
        try {
            await sprintsApi.updateBacklogItem(itemId, editForm)
            setItems(prev => prev.map(i => i.id === itemId ? { ...i, ...editForm } : i))
            setEditingItemId(null)
            showToast('Kaydedildi', 'success')
        } catch {
            showToast('Güncelleme başarısız', 'error')
        }
    }

    const handleStatus = async (status: string) => {
        if (!selected) return
        setStatusLoading(true)
        try {
            await sprintsApi.update(selected.id, { status })
            setSelected(s => s ? { ...s, status: status as any } : s)
            setSprints(prev => prev.map(s => s.id === selected.id ? { ...s, status: status as any } : s))
            showToast(status === 'active' ? 'Sprint başlatıldı! 🚀' : 'Sprint tamamlandı! 🎉', 'success')
            if (status === 'completed') {
                const vel = await sprintsApi.velocity(teamId || undefined)
                setVelocity(vel)
                setShowCompletionModal(true)
            }
        } catch {
            showToast('Durum güncellenemedi', 'error')
        } finally {
            setStatusLoading(false)
        }
    }

    const handleDeleteSprint = async () => {
        if (!selected) return
        if (!confirmDelSprint) { setConfirmDelSprint(true); return }
        try {
            await sprintsApi.delete(selected.id)
            setSelected(null)
            setItems([])
            setConfirmDelSprint(false)
            showToast('Sprint silindi', 'success')
            const updated = await sprintsApi.list(teamId || undefined)
            setSprints(updated)
            if (updated.length > 0) await loadDetail(updated[0])
        } catch {
            showToast('Sprint silinemedi', 'error')
        }
    }

    const handleEstimate = async () => {
        if (!newItem.title.trim()) return
        setEstimating(true)
        try {
            const est = await sprintsApi.estimate(newItem.title, newItem.description)
            setEstimation(est)
            const closest = SP_OPTIONS.reduce((a, b) =>
                Math.abs(b - est.estimated_points) < Math.abs(a - est.estimated_points) ? b : a
            )
            setNewItem(p => ({ ...p, story_points: closest }))
        } catch {
            showToast('AI tahmini başarısız', 'error')
        } finally {
            setEstimating(false)
        }
    }

    // ── Drag & drop ───────────────────────────────────────────────
    const getColAt = (x: number, y: number) => {
        for (const [id, el] of Object.entries(colRefs.current)) {
            if (!el) continue
            const r = el.getBoundingClientRect()
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return id
        }
        return null
    }

    const onPointerDown = (e: React.PointerEvent, item: BacklogItem) => {
        if (e.button !== 0 || editingItemId === item.id) return
        e.preventDefault()
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
        dragRef.current = { id: item.id, sx: e.clientX, sy: e.clientY, ox: e.clientX - rect.left, oy: e.clientY - rect.top, live: false }

        const onMove = (ev: PointerEvent) => {
            const st = dragRef.current
            if (!st) return
            if (!st.live) {
                if (Math.hypot(ev.clientX - st.sx, ev.clientY - st.sy) < 5) return
                st.live = true; setDraggingId(st.id)
            }
            setDragPos({ x: ev.clientX - st.ox, y: ev.clientY - st.oy })
            setDragOverCol(getColAt(ev.clientX, ev.clientY))
        }
        const onUp = (ev: PointerEvent) => {
            document.removeEventListener('pointermove', onMove)
            document.removeEventListener('pointerup', onUp)
            const st = dragRef.current; dragRef.current = null
            if (!st) return
            if (st.live) { const c = getColAt(ev.clientX, ev.clientY); if (c) handleMoveItem(st.id, c) }
            setDraggingId(null); setDragOverCol(null)
        }
        document.addEventListener('pointermove', onMove)
        document.addEventListener('pointerup', onUp)
    }

    const displayedItems = items.map(i => i.id in pendingMoves ? { ...i, column: pendingMoves[i.id] } : i)
    const maxVel = velocity ? Math.max(...velocity.sprints.map(s => s.completed_points), 1) : 1
    const days = selected ? daysLeft(selected.end_date) : 0

    // ── Sprint health score ────────────────────────────────────────
    // Geçen süre % vs tamamlanan SP % karşılaştırması
    const healthScore = (() => {
        if (!selected || selected.status !== 'active') return null
        const totalDays = Math.max(
            Math.ceil((new Date(selected.end_date).getTime() - new Date(selected.start_date).getTime()) / 86_400_000), 1
        )
        const elapsedDays = Math.max(
            Math.ceil((Date.now() - new Date(selected.start_date).getTime()) / 86_400_000), 0
        )
        const timeProgress  = Math.min(elapsedDays / totalDays, 1) * 100
        const spProgress    = selected.progress ?? 0
        const diff          = spProgress - timeProgress
        if (diff >= 10)  return { label: 'İyi Gidiyor', color: 'emerald', icon: 'up'   } as const
        if (diff >= -10) return { label: 'Yolda',       color: 'amber',   icon: 'flat' } as const
        return               { label: 'Geride',        color: 'red',     icon: 'down' } as const
    })()

    // Sidebar pinned veya hover = açık
    const sidebarOpen = sidebarPinned || sidebarHovering

    // ── Filtered / searched items ─────────────────────────────────
    const filteredItems = displayedItems.filter(item => {
        if (search         && !item.title.toLowerCase().includes(search.toLowerCase())) return false
        if (filterPriority && item.priority !== filterPriority)                         return false
        return true
    })

    // ── Loading ───────────────────────────────────────────────────
    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="text-center">
                <Loader2 size={32} className="animate-spin text-violet-500 mx-auto mb-3" />
                <p className="text-[13px] text-slate-400">Sprintler yükleniyor...</p>
            </div>
        </div>
    )

    // ── Render ────────────────────────────────────────────────────
    return (
        <div className="h-full flex gap-5 min-h-0">

            {/* ── Left sidebar (collapsible) ────────────────────── */}
            <div
                className={`shrink-0 flex flex-col relative transition-[width] duration-300 ease-in-out overflow-hidden ${sidebarOpen ? 'w-60' : 'w-10'}`}
                onMouseEnter={() => setSidebarHovering(true)}
                onMouseLeave={() => setSidebarHovering(false)}
            >
                {/* ── Mini rail — görünür yalnızca collapsed'da ─── */}
                <div className={`absolute inset-0 flex flex-col items-center pt-2.5 gap-3 transition-opacity duration-300 ${sidebarOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                    {/* Yeni sprint butonu */}
                    <button
                        onClick={() => { setSidebarPinned(true); setShowNewSprint(true) }}
                        className="w-8 h-8 rounded-xl bg-violet-100 text-violet-600 hover:bg-violet-200 flex items-center justify-center transition-colors shrink-0"
                        title="Yeni Sprint"
                    >
                        <Plus size={14} />
                    </button>
                    {/* Sprint durum noktaları */}
                    <div className="flex flex-col items-center gap-2">
                        {sprints.map(sprint => {
                            const isActive = selected?.id === sprint.id
                            const dotColor = sprint.status === 'active'    ? 'bg-emerald-500'
                                           : sprint.status === 'completed' ? 'bg-blue-400'
                                           :                                  'bg-slate-300'
                            return (
                                <button
                                    key={sprint.id}
                                    onClick={() => loadDetail(sprint)}
                                    title={sprint.name}
                                    className={`rounded-full transition-[transform,opacity] duration-200 ${dotColor} ${
                                        isActive
                                            ? 'w-3 h-3 ring-2 ring-violet-400 ring-offset-1 scale-110'
                                            : 'w-2.5 h-2.5 hover:scale-125 opacity-70 hover:opacity-100'
                                    }`}
                                />
                            )
                        })}
                    </div>
                    {/* Expand hint */}
                    <div className="mt-auto mb-4">
                        <GitBranch size={13} className="text-slate-300" />
                    </div>
                </div>

                {/* ── Full content — görünür yalnızca expanded'da ── */}
                <div className={`flex flex-col gap-3 min-w-[240px] transition-opacity duration-300 ${sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'} overflow-y-auto h-full`}>

                    <div className="flex items-center justify-between">
                        <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Sprintler</h2>
                        <button
                            onClick={() => setShowNewSprint(true)}
                            className="w-7 h-7 rounded-lg bg-violet-100 text-violet-600 hover:bg-violet-200 flex items-center justify-center transition-colors"
                            title="Yeni Sprint"
                        >
                            <Plus size={14} />
                        </button>
                    </div>

                    {/* Sprint list */}
                    <div className="space-y-1.5">
                        {sprints.length === 0 && (
                            <div className="text-center py-10">
                                <GitBranch size={28} className="mx-auto text-slate-300 mb-2" />
                                <p className="text-[12px] text-slate-400 mb-3">Henüz sprint yok</p>
                                <button onClick={() => setShowNewSprint(true)} className="text-[12px] text-violet-600 hover:underline">+ Oluştur</button>
                            </div>
                        )}
                        {sprints.map(sprint => {
                            const isActive = selected?.id === sprint.id
                            const sc = sprint.status === 'active'     ? { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Aktif' }
                                     : sprint.status === 'completed'  ? { bg: 'bg-blue-100',    text: 'text-blue-700',    label: 'Bitti' }
                                     :                                  { bg: 'bg-slate-100',    text: 'text-slate-500',   label: 'Planlama' }
                            return (
                                <button
                                    key={sprint.id}
                                    onClick={() => loadDetail(sprint)}
                                    className={`w-full text-left p-3 rounded-xl border transition-colors duration-200 ${isActive ? 'bg-violet-50 dark:bg-violet-900/30 border-violet-200 dark:border-violet-700 shadow-sm' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-violet-200 dark:hover:border-violet-600 hover:bg-violet-50/40 dark:hover:bg-violet-900/20'}`}
                                >
                                    <div className="flex items-center justify-between mb-1 gap-1">
                                        <span className={`font-semibold text-[12px] truncate ${isActive ? 'text-violet-900' : 'text-slate-800'}`}>{sprint.name}</span>
                                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${sc.bg} ${sc.text}`}>{sc.label}</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400">{fmt(sprint.start_date)} → {fmt(sprint.end_date)}</p>
                                </button>
                            )
                        })}
                    </div>

                    {/* Velocity chart */}
                    {velocity && velocity.sprints.length > 0 && (
                        <div>
                            <div className="h-px bg-slate-200 mb-4 mt-1" />
                            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                                <BarChart2 size={11} /> Velocity
                            </h3>
                            <div className="flex items-end gap-1.5 h-14">
                                {[...velocity.sprints].reverse().map((v, i) => (
                                    <div key={i} className="flex-1 flex flex-col items-center gap-0.5" title={`${v.sprint_name}: ${v.completed_points} SP`}>
                                        <span className="text-[9px] text-slate-400 font-semibold">{v.completed_points}</span>
                                        <div
                                            className="w-full bg-violet-400 rounded-t opacity-80 hover:opacity-100 transition-opacity"
                                            style={{ height: `${Math.max((v.completed_points / maxVel) * 40, 3)}px` }}
                                        />
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center justify-between mt-2 text-[10px] text-slate-400">
                                <span>Ort. <span className="font-bold text-slate-600">{velocity.average_velocity}</span> SP</span>
                                <span className={velocity.trend === 'up' ? 'text-emerald-600 font-semibold' : ''}>
                                    {velocity.trend === 'up' ? '↑ Artıyor' : '→ Stabil'}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Main content ──────────────────────────────────── */}
            <div className="flex-1 flex flex-col min-h-0 gap-4">

                {!selected ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                            <GitBranch size={44} className="mx-auto text-slate-200 mb-4" />
                            <h3 className="text-base font-semibold text-slate-400 mb-1">Sprint seçin veya oluşturun</h3>
                            <p className="text-[13px] text-slate-400 mb-4">Sol panelden bir sprint seçin</p>
                            <button
                                onClick={() => setShowNewSprint(true)}
                                className="px-4 py-2 bg-violet-600 text-white rounded-xl text-[13px] font-semibold hover:bg-violet-700 transition"
                            >
                                <Plus size={13} className="inline mr-1.5" />İlk Sprinti Oluştur
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Sprint header card */}
                        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shrink-0 shadow-sm">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                                        <h1 className="text-lg font-bold text-slate-900 truncate">{selected.name}</h1>
                                        {selected.status === 'active' && (
                                            <span className="flex items-center gap-1 text-[9px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full shrink-0">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> AKTİF
                                            </span>
                                        )}
                                        {selected.status === 'completed' && (
                                            <span className="text-[9px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full shrink-0">✓ TAMAMLANDI</span>
                                        )}
                                        {selected.status === 'planning' && (
                                            <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full shrink-0">PLANLAMA</span>
                                        )}
                                        {healthScore && (
                                            <span className={`flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                                healthScore.color === 'emerald' ? 'bg-emerald-50 text-emerald-700' :
                                                healthScore.color === 'amber'   ? 'bg-amber-50  text-amber-700'   :
                                                                                  'bg-red-50    text-red-700'
                                            }`}>
                                                {healthScore.icon === 'up'   ? <TrendingUp   size={9} /> :
                                                 healthScore.icon === 'down' ? <TrendingDown size={9} /> :
                                                                               <Minus        size={9} />}
                                                {healthScore.label}
                                            </span>
                                        )}
                                    </div>
                                    {selected.goal && (
                                        <p className="text-[12px] text-slate-500 flex items-center gap-1.5 mb-1">
                                            <Target size={11} className="text-violet-500 shrink-0" />{selected.goal}
                                        </p>
                                    )}
                                    <div className="flex items-center gap-4 flex-wrap">
                                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                            <Calendar size={10} /> {fmt(selected.start_date)} – {fmt(selected.end_date)}
                                        </span>
                                        {selected.status === 'active' && (
                                            <span className={`text-[11px] font-semibold flex items-center gap-1 ${days < 3 ? 'text-red-600' : days < 7 ? 'text-amber-600' : 'text-slate-500'}`}>
                                                <Clock size={10} />
                                                {days > 0 ? `${days} gün kaldı` : days === 0 ? 'Son gün!' : 'Süre doldu'}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Action buttons */}
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        onClick={() => setShowNewItem(true)}
                                        className="flex items-center gap-1.5 px-3 py-2 bg-violet-600 text-white rounded-xl text-[12px] font-semibold hover:bg-violet-700 transition shadow-sm"
                                    >
                                        <Plus size={13} /> Görev Ekle
                                    </button>
                                    {selected.status === 'planning' && (
                                        <button onClick={() => handleStatus('active')} disabled={statusLoading}
                                            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-xl text-[12px] font-semibold hover:bg-emerald-700 transition disabled:opacity-60">
                                            {statusLoading ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />} Başlat
                                        </button>
                                    )}
                                    {selected.status === 'active' && (
                                        <button onClick={() => handleStatus('completed')} disabled={statusLoading}
                                            className="flex items-center gap-1.5 px-3 py-2 bg-violet-600 text-white rounded-xl text-[12px] font-semibold hover:bg-violet-700 transition disabled:opacity-60">
                                            {statusLoading ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />} Tamamla
                                        </button>
                                    )}
                                    <button
                                        onClick={handleDeleteSprint}
                                        title={confirmDelSprint ? 'Silmek için tekrar tıkla' : 'Sprinti Sil'}
                                        className={`p-2 rounded-xl border text-[12px] transition ${confirmDelSprint ? 'bg-red-600 text-white border-red-600' : 'border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50'}`}
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </div>

                            {/* Progress */}
                            <div className="mt-3 pt-3 border-t border-slate-100">
                                <div className="flex items-center justify-between text-[11px] mb-1.5">
                                    <span className="text-slate-500 flex gap-3">
                                        <span><span className="font-bold text-slate-700">{selected.completed_points ?? 0}</span> / {selected.total_points ?? 0} SP tamamlandı</span>
                                        <span>{selected.items_count ?? 0} görev</span>
                                    </span>
                                    <span className="font-bold text-slate-700">{selected.progress ?? 0}%</span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-gradient-to-r from-violet-500 to-violet-400 rounded-full transition-all duration-500"
                                        style={{ width: `${selected.progress ?? 0}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* ── Search & filter toolbar ───────────── */}
                        <div className="flex items-center gap-2 shrink-0">
                            <div className="relative flex-1">
                                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                <input
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                    placeholder="Görevlerde ara…"
                                    className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[12px] text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
                                />
                                {search && (
                                    <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition">
                                        <X size={12} />
                                    </button>
                                )}
                            </div>
                            <div className="flex items-center gap-1">
                                {[null, 'urgent', 'high', 'medium', 'low'].map(p => {
                                    const cfg = p ? PRIORITY_CFG[p as keyof typeof PRIORITY_CFG] : null
                                    const active = filterPriority === p
                                    return (
                                        <button
                                            key={p ?? 'all'}
                                            onClick={() => setFilterPriority(p)}
                                            className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition border ${
                                                active
                                                    ? p ? `${cfg!.bg} ${cfg!.text} border-current` : 'bg-violet-100 text-violet-700 border-violet-300'
                                                    : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600'
                                            }`}
                                        >
                                            {p ? cfg!.label : <SlidersHorizontal size={11} />}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>

                        {/* Kanban */}
                        {itemLoading ? (
                            <div className="flex-1 flex items-center justify-center">
                                <Loader2 size={22} className="animate-spin text-violet-400" />
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-hidden min-h-0">
                                <div className="flex gap-3 h-full pb-2">
                                    {COLUMNS.map(col => {
                                        const colItems = filteredItems.filter(i => i.column === col.id)
                                        const isOver   = dragOverCol === col.id
                                        const colSP    = colItems.reduce((s, i) => s + (i.story_points || 0), 0)
                                        return (
                                            <div
                                                key={col.id}
                                                ref={el => { colRefs.current[col.id] = el }}
                                                className={`flex-1 min-w-0 flex flex-col rounded-2xl border p-3 transition-all duration-150 max-h-full ${isOver ? 'bg-violet-50 border-violet-300 ring-2 ring-violet-200 ring-offset-1' : 'bg-slate-50 border-slate-200'}`}
                                            >
                                                {/* Column header */}
                                                <div className="flex items-center gap-2 mb-3 px-0.5 shrink-0">
                                                    <div className={`w-2 h-2 rounded-full shrink-0 ${col.color}`} />
                                                    <span className="text-[12px] font-bold text-slate-700 flex-1 truncate">{col.label}</span>
                                                    <span className="text-[10px] text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded-full font-semibold">{colItems.length}</span>
                                                    {colSP > 0 && (
                                                        <span className="text-[10px] text-violet-600 bg-violet-100 px-1.5 py-0.5 rounded-full font-bold">{colSP}sp</span>
                                                    )}
                                                </div>

                                                {/* Drop hint */}
                                                {isOver && colItems.length === 0 && (
                                                    <div className="flex items-center justify-center border-2 border-dashed border-violet-300 rounded-xl mb-2 min-h-[56px] animate-fadeIn">
                                                        <p className="text-[11px] text-violet-400 font-medium">Buraya bırak</p>
                                                    </div>
                                                )}

                                                {/* Items */}
                                                <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
                                                    {colItems.map(item => {
                                                        const isDragging = draggingId === item.id
                                                        const pc = PRIORITY_CFG[item.priority] || PRIORITY_CFG.medium
                                                        const isEditing = editingItemId === item.id
                                                        return (
                                                            <div
                                                                key={item.id}
                                                                onPointerDown={e => onPointerDown(e, item)}
                                                                className={`bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 border-l-4 ${pc.borderL} rounded-xl p-2.5 transition-all group select-none ${isDragging ? 'opacity-30 scale-[0.97] cursor-grabbing' : 'cursor-grab hover:shadow-md hover:-translate-y-px'}`}
                                                            >
                                                                {isEditing ? (
                                                                    <div onPointerDown={e => e.stopPropagation()} className="space-y-2">
                                                                        <input
                                                                            autoFocus
                                                                            value={editForm.title}
                                                                            onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))}
                                                                            onKeyDown={e => { if (e.key === 'Enter') handleSaveEdit(item.id); if (e.key === 'Escape') setEditingItemId(null) }}
                                                                            className="w-full text-[12px] font-medium border border-blue-300 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-300/30"
                                                                        />
                                                                        <div className="flex gap-1.5">
                                                                            <select value={editForm.story_points} onChange={e => setEditForm(p => ({ ...p, story_points: +e.target.value }))}
                                                                                className="flex-1 text-[11px] border border-slate-200 rounded-lg px-1.5 py-1 focus:outline-none">
                                                                                {SP_OPTIONS.map(p => <option key={p} value={p}>{p} SP</option>)}
                                                                            </select>
                                                                            <select value={editForm.priority} onChange={e => setEditForm(p => ({ ...p, priority: e.target.value as BacklogItem['priority'] }))}
                                                                                className="flex-1 text-[11px] border border-slate-200 rounded-lg px-1.5 py-1 focus:outline-none">
                                                                                <option value="urgent">Acil</option>
                                                                                <option value="high">Yüksek</option>
                                                                                <option value="medium">Orta</option>
                                                                                <option value="low">Düşük</option>
                                                                            </select>
                                                                        </div>
                                                                        <div className="flex gap-1.5">
                                                                            <button onClick={() => handleSaveEdit(item.id)}
                                                                                className="flex-1 py-1 bg-violet-600 text-white text-[11px] font-bold rounded-lg hover:bg-violet-700 transition flex items-center justify-center gap-1">
                                                                                <Check size={11} /> Kaydet
                                                                            </button>
                                                                            <button onClick={() => setEditingItemId(null)}
                                                                                className="px-2 py-1 border border-slate-200 text-slate-500 text-[11px] rounded-lg hover:bg-slate-50 transition">
                                                                                İptal
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <>
                                                                        <div className="flex items-start gap-1 mb-1.5">
                                                                            <p
                                                                                className="text-[12px] font-semibold text-slate-800 leading-snug flex-1 cursor-pointer hover:text-violet-700 transition-colors"
                                                                                onPointerDown={e => e.stopPropagation()}
                                                                                onClick={() => setDetailItem(item)}
                                                                            >
                                                                                {item.title}
                                                                            </p>
                                                                            <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0" onPointerDown={e => e.stopPropagation()}>
                                                                                {/* Quick-move (hover-to-open) */}
                                                                                <div
                                                                                    className="relative"
                                                                                    onMouseEnter={() => setQuickMoveId(item.id)}
                                                                                    onMouseLeave={() => setQuickMoveId(null)}
                                                                                >
                                                                                    <button
                                                                                        className={`p-0.5 rounded transition ${quickMoveId === item.id ? 'text-violet-600 bg-violet-50' : 'text-slate-300 hover:text-violet-600 hover:bg-violet-50'}`}
                                                                                        title="Kolonu değiştir"
                                                                                    >
                                                                                        <ChevronDown size={11} />
                                                                                    </button>
                                                                                    {quickMoveId === item.id && (
                                                                                        <div className="absolute right-0 top-full mt-0.5 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden min-w-[120px] animate-dropdownIn">
                                                                                            {COLUMNS.filter(c => c.id !== item.column).map(c => (
                                                                                                <button
                                                                                                    key={c.id}
                                                                                                    onClick={() => { handleMoveItem(item.id, c.id); setQuickMoveId(null) }}
                                                                                                    className="w-full flex items-center gap-2 px-3 py-2 text-[11px] font-medium text-slate-700 hover:bg-violet-50 hover:text-violet-700 transition"
                                                                                                >
                                                                                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.color}`} />
                                                                                                    {c.label}
                                                                                                </button>
                                                                                            ))}
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                                <button
                                                                                    onClick={() => { setEditingItemId(item.id); setEditForm({ title: item.title, story_points: item.story_points || 3, priority: item.priority }) }}
                                                                                    className="p-0.5 rounded text-slate-300 hover:text-blue-600 hover:bg-blue-50 transition"
                                                                                >
                                                                                    <Pencil size={11} />
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => handleDeleteItem(item.id)}
                                                                                    className={`p-0.5 rounded transition ${confirmDelItem === item.id ? 'text-white bg-red-500' : 'text-slate-300 hover:text-red-500 hover:bg-red-50'}`}
                                                                                >
                                                                                    <Trash2 size={11} />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                                            {item.story_points != null && (
                                                                                <span className="text-[10px] font-bold bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">
                                                                                    {item.story_points} SP
                                                                                </span>
                                                                            )}
                                                                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${pc.bg} ${pc.text}`}>
                                                                                {pc.label}
                                                                            </span>
                                                                            {item.labels?.map(l => (
                                                                                <span key={l} className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">{l}</span>
                                                                            ))}
                                                                        </div>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )
                                                    })}
                                                    {colItems.length === 0 && !isOver && (
                                                        <p className="text-center text-[11px] text-slate-300 py-4">Görev yok</p>
                                                    )}
                                                </div>

                                                {/* Quick add */}
                                                <button
                                                    onClick={() => { setNewItem(p => ({ ...p, column: col.id })); setShowNewItem(true) }}
                                                    className="mt-2 shrink-0 flex items-center justify-center gap-1 py-1.5 text-[11px] text-slate-400 hover:text-violet-600 hover:bg-violet-50 rounded-xl transition border border-transparent hover:border-violet-200"
                                                >
                                                    <Plus size={11} /> Ekle
                                                </button>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ── Drag preview ──────────────────────────────────── */}
            {draggingId && (() => {
                const item = items.find(i => i.id === draggingId)
                if (!item) return null
                const pc = PRIORITY_CFG[item.priority] || PRIORITY_CFG.medium
                return (
                    <div className="fixed z-[9999] pointer-events-none rotate-2 drop-shadow-2xl" style={{ top: 0, left: 0, transform: `translate(${dragPos.x}px, ${dragPos.y}px)`, willChange: 'transform', width: 210 }}>
                        <div className={`bg-white dark:bg-slate-800 border-2 border-violet-400 border-l-4 ${pc.borderL} rounded-xl p-2.5`}>
                            <p className="text-[12px] font-semibold text-slate-800 mb-1.5 leading-snug">{item.title}</p>
                            <div className="flex gap-1.5">
                                {item.story_points != null && <span className="text-[10px] font-bold bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">{item.story_points} SP</span>}
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${pc.bg} ${pc.text}`}>{pc.label}</span>
                            </div>
                        </div>
                    </div>
                )
            })()}

            {/* ── Item Detail Panel ─────────────────────────────── */}
            {detailItem && (
                <div
                    className="fixed inset-0 z-50 flex justify-end"
                    onClick={() => setDetailItem(null)}
                >
                    {/* backdrop */}
                    <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px]" />
                    {/* panel */}
                    <div
                        className="relative w-[360px] h-full bg-white shadow-2xl flex flex-col overflow-hidden"
                        onClick={e => e.stopPropagation()}
                        style={{ animation: 'slideInRight 0.22s cubic-bezier(0.16,1,0.3,1)' }}
                    >
                        {/* Header */}
                        <div className={`px-5 pt-5 pb-4 border-b border-slate-100 ${
                            PRIORITY_CFG[detailItem.priority]?.bg || 'bg-slate-50'
                        }`}>
                            <div className="flex items-start justify-between gap-3 mb-3">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${PRIORITY_CFG[detailItem.priority]?.bg} ${PRIORITY_CFG[detailItem.priority]?.text}`}>
                                        {PRIORITY_CFG[detailItem.priority]?.label}
                                    </span>
                                    {detailItem.story_points != null && (
                                        <span className="text-[10px] font-bold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">
                                            {detailItem.story_points} SP
                                        </span>
                                    )}
                                    <span className="text-[9px] bg-white/70 text-slate-500 px-2 py-0.5 rounded-full border border-slate-200 font-medium">
                                        {COLUMNS.find(c => c.id === detailItem.column)?.label ?? detailItem.column}
                                    </span>
                                </div>
                                <button
                                    onClick={() => setDetailItem(null)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:bg-white/60 hover:text-slate-600 transition shrink-0"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                            <h2 className="text-[15px] font-bold text-slate-900 leading-snug">{detailItem.title}</h2>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                            {/* Description */}
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Açıklama</p>
                                {detailItem.description ? (
                                    <p className="text-[13px] text-slate-700 leading-relaxed">{detailItem.description}</p>
                                ) : (
                                    <p className="text-[12px] text-slate-300 italic">Açıklama eklenmemiş</p>
                                )}
                            </div>

                            {/* Labels */}
                            {detailItem.labels?.length > 0 && (
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Etiketler</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {detailItem.labels.map(l => (
                                            <span key={l} className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-medium">{l}</span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Move to column */}
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Kolona Taşı</p>
                                <div className="grid grid-cols-1 gap-1">
                                    {COLUMNS.map(c => (
                                        <button
                                            key={c.id}
                                            onClick={() => { handleMoveItem(detailItem.id, c.id); setDetailItem(prev => prev ? { ...prev, column: c.id } : null) }}
                                            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12px] font-medium transition border ${
                                                detailItem.column === c.id
                                                    ? 'bg-violet-50 border-violet-200 text-violet-700 font-semibold'
                                                    : 'bg-white border-slate-200 text-slate-600 hover:border-violet-200 hover:bg-violet-50/50 hover:text-violet-700'
                                            }`}
                                        >
                                            <span className={`w-2 h-2 rounded-full shrink-0 ${c.color}`} />
                                            {c.label}
                                            {detailItem.column === c.id && <Check size={12} className="ml-auto text-violet-600" />}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-5 py-4 border-t border-slate-100 flex gap-2">
                            <button
                                onClick={() => {
                                    setEditingItemId(detailItem.id)
                                    setEditForm({ title: detailItem.title, story_points: detailItem.story_points || 3, priority: detailItem.priority })
                                    setDetailItem(null)
                                }}
                                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-violet-600 text-white rounded-xl text-[12px] font-semibold hover:bg-violet-700 transition"
                            >
                                <Pencil size={12} /> Düzenle
                            </button>
                            <button
                                onClick={() => { handleDeleteItem(detailItem.id); setDetailItem(null) }}
                                className="px-3 py-2.5 border border-red-200 text-red-500 rounded-xl text-[12px] hover:bg-red-50 transition"
                            >
                                <Trash2 size={13} />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Sprint Completion Modal ────────────────────────── */}
            {showCompletionModal && selected && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl p-8 w-full max-w-sm shadow-2xl text-center">
                        <div className="w-16 h-16 bg-gradient-to-br from-violet-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                            <Trophy size={28} className="text-white" />
                        </div>
                        <h2 className="text-[18px] font-bold text-slate-900 mb-1">Sprint Tamamlandı! 🎉</h2>
                        <p className="text-[13px] text-slate-500 mb-6">{selected.name}</p>

                        <div className="grid grid-cols-3 gap-3 mb-6">
                            <div className="bg-violet-50 rounded-xl p-3">
                                <p className="text-[22px] font-extrabold text-violet-700">{selected.completed_points ?? 0}</p>
                                <p className="text-[10px] text-violet-500 font-semibold mt-0.5">SP Tamamlandı</p>
                            </div>
                            <div className="bg-emerald-50 rounded-xl p-3">
                                <p className="text-[22px] font-extrabold text-emerald-700">
                                    {displayedItems.filter(i => i.column === 'done').length}
                                </p>
                                <p className="text-[10px] text-emerald-500 font-semibold mt-0.5">Görev Bitti</p>
                            </div>
                            <div className="bg-amber-50 rounded-xl p-3">
                                <p className="text-[22px] font-extrabold text-amber-700">
                                    {displayedItems.filter(i => i.column !== 'done').length}
                                </p>
                                <p className="text-[10px] text-amber-500 font-semibold mt-0.5">Yarım Kaldı</p>
                            </div>
                        </div>

                        {velocity && (
                            <div className="flex items-center justify-center gap-2 mb-6 text-[12px] text-slate-500">
                                <TrendingUp size={14} className="text-emerald-500" />
                                <span>Ortalama velocity: <strong className="text-slate-700">{velocity.average_velocity} SP</strong></span>
                            </div>
                        )}

                        <button
                            onClick={() => setShowCompletionModal(false)}
                            className="w-full py-3 bg-violet-600 text-white rounded-xl text-[13px] font-semibold hover:bg-violet-700 transition"
                        >
                            Harika, devam et!
                        </button>
                    </div>
                </div>
            )}

            {/* ── New Sprint modal ──────────────────────────────── */}
            {showNewSprint && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowNewSprint(false)}>
                    <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-[15px] font-bold text-slate-900 flex items-center gap-2">
                                <GitBranch size={17} className="text-violet-500" /> Yeni Sprint
                            </h2>
                            <button onClick={() => setShowNewSprint(false)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 transition"><X size={15} /></button>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Sprint Adı *</label>
                                <input
                                    autoFocus type="text"
                                    value={newSprint.name}
                                    onChange={e => setNewSprint(p => ({ ...p, name: e.target.value }))}
                                    onKeyDown={e => e.key === 'Enter' && handleCreateSprint()}
                                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
                                    placeholder="Sprint 1, Q1 Çeyreği..."
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Sprint Hedefi</label>
                                <input
                                    type="text"
                                    value={newSprint.goal}
                                    onChange={e => setNewSprint(p => ({ ...p, goal: e.target.value }))}
                                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
                                    placeholder="Bu sprintte neyi başarmak istiyoruz?"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Başlangıç *</label>
                                    <input type="date" value={newSprint.start_date} onChange={e => setNewSprint(p => ({ ...p, start_date: e.target.value }))}
                                        className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Bitiş *</label>
                                    <input type="date" value={newSprint.end_date} onChange={e => setNewSprint(p => ({ ...p, end_date: e.target.value }))}
                                        className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400" />
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-2.5 mt-5">
                            <button onClick={() => setShowNewSprint(false)} className="flex-1 py-2.5 border border-slate-200 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">İptal</button>
                            <button onClick={handleCreateSprint} className="flex-1 py-2.5 bg-violet-600 text-white rounded-xl text-[13px] font-semibold hover:bg-violet-700 transition">Oluştur</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── New Item modal ────────────────────────────────── */}
            {showNewItem && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => { setShowNewItem(false); setEstimation(null) }}>
                    <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-[15px] font-bold text-slate-900">Görev Ekle</h2>
                            <button onClick={() => { setShowNewItem(false); setEstimation(null) }} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 transition"><X size={15} /></button>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Başlık *</label>
                                <input
                                    autoFocus type="text"
                                    value={newItem.title}
                                    onChange={e => setNewItem(p => ({ ...p, title: e.target.value }))}
                                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400"
                                    placeholder="Kullanıcı giriş ekranı refactor..."
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Açıklama</label>
                                <textarea
                                    value={newItem.description}
                                    onChange={e => setNewItem(p => ({ ...p, description: e.target.value }))}
                                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30 focus:border-violet-400 h-16 resize-none"
                                    placeholder="Detaylar..."
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Sütun</label>
                                    <select value={newItem.column} onChange={e => setNewItem(p => ({ ...p, column: e.target.value }))}
                                        className="w-full px-2 py-2.5 border border-slate-200 rounded-xl text-[11px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30">
                                        {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Öncelik</label>
                                    <select value={newItem.priority} onChange={e => setNewItem(p => ({ ...p, priority: e.target.value }))}
                                        className="w-full px-2 py-2.5 border border-slate-200 rounded-xl text-[11px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30">
                                        <option value="urgent">Acil</option>
                                        <option value="high">Yüksek</option>
                                        <option value="medium">Orta</option>
                                        <option value="low">Düşük</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Story Points</label>
                                    <div className="flex gap-1">
                                        <select value={newItem.story_points} onChange={e => setNewItem(p => ({ ...p, story_points: +e.target.value }))}
                                            className="flex-1 px-1.5 py-2.5 border border-slate-200 rounded-xl text-[11px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-400/30">
                                            {SP_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                        <button
                                            onClick={handleEstimate}
                                            disabled={estimating || !newItem.title.trim()}
                                            title="AI ile tahmin et"
                                            className="p-2 bg-violet-50 rounded-xl hover:bg-violet-100 transition disabled:opacity-50"
                                        >
                                            {estimating ? <Loader2 size={14} className="animate-spin text-violet-600" /> : <Brain size={14} className="text-violet-600" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* AI estimation result */}
                            {estimation && (
                                <div className="p-3 bg-violet-50 border border-violet-200 rounded-xl">
                                    <div className="flex items-center justify-between mb-1">
                                        <p className="text-[12px] font-semibold text-violet-800 flex items-center gap-1.5">
                                            <Brain size={12} /> AI Tahmini: <span className="text-violet-600">{estimation.estimated_points} SP</span>
                                        </p>
                                        <span className="text-[10px] text-violet-500 font-medium">%{Math.round(estimation.confidence * 100)} güven</span>
                                    </div>
                                    <p className="text-[11px] text-violet-600 mb-2">{estimation.reasoning}</p>
                                    <div className="flex gap-1 flex-wrap">
                                        <span className="text-[10px] text-violet-400 mr-1">Alternatifler:</span>
                                        {estimation.alternatives.map(a => (
                                            <button key={a} onClick={() => setNewItem(p => ({ ...p, story_points: a }))}
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${newItem.story_points === a ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-600 hover:bg-violet-200'}`}>
                                                {a}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="flex gap-2.5 mt-5">
                            <button onClick={() => { setShowNewItem(false); setEstimation(null) }} className="flex-1 py-2.5 border border-slate-200 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">İptal</button>
                            <button onClick={handleCreateItem} disabled={!newItem.title.trim()} className="flex-1 py-2.5 bg-violet-600 text-white rounded-xl text-[13px] font-semibold hover:bg-violet-700 transition disabled:opacity-50">Ekle</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
