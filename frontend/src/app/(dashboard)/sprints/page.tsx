'use client'

import { useEffect, useState } from 'react'
import { sprintsApi } from '@/lib/api'
import {
    GitBranch, Plus, Calendar, Target, TrendingUp, Zap,
    ChevronRight, Trash2, GripVertical, X, Brain,
} from 'lucide-react'

interface Sprint {
    id: number
    name: string
    goal: string
    start_date: string
    end_date: string
    status: string
    team_id?: string
    items?: BacklogItem[]
    total_points?: number
    completed_points?: number
    items_count?: number
    progress?: number
}

interface BacklogItem {
    id: number
    title: string
    description: string
    story_points: number | null
    priority: string
    sprint_id: number | null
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

const COLUMNS = [
    { id: 'backlog', label: 'Backlog', color: 'bg-slate-500' },
    { id: 'todo', label: 'Yapılacak', color: 'bg-blue-500' },
    { id: 'in_progress', label: 'Devam Eden', color: 'bg-amber-500' },
    { id: 'in_review', label: 'İnceleme', color: 'bg-purple-500' },
    { id: 'done', label: 'Tamamlandı', color: 'bg-green-500' },
]

const STORY_POINT_OPTIONS = [1, 2, 3, 5, 8, 13, 21]

const PRIORITY_COLORS: Record<string, string> = {
    urgent: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
    high: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300',
    medium: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
    low: 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300',
}

export default function SprintsPage() {
    const [sprints, setSprints] = useState<Sprint[]>([])
    const [selectedSprint, setSelectedSprint] = useState<Sprint | null>(null)
    const [backlogItems, setBacklogItems] = useState<BacklogItem[]>([])
    const [loading, setLoading] = useState(true)
    const [showNewSprint, setShowNewSprint] = useState(false)
    const [showNewItem, setShowNewItem] = useState(false)
    const [activeView, setActiveView] = useState<'kanban' | 'list'>('kanban')
    const [estimation, setEstimation] = useState<Estimation | null>(null)

    const [newSprint, setNewSprint] = useState({
        name: '', goal: '', start_date: '', end_date: ''
    })
    const [newItem, setNewItem] = useState({
        title: '', description: '', story_points: 3, priority: 'medium', column: 'backlog'
    })

    useEffect(() => {
        loadSprints()
    }, [])

    // ESC key closes open modals
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showNewItem) { setShowNewItem(false); setEstimation(null) }
                else if (showNewSprint) setShowNewSprint(false)
            }
        }
        document.addEventListener('keydown', handler)
        return () => document.removeEventListener('keydown', handler)
    }, [showNewItem, showNewSprint])

    const loadSprints = async () => {
        setLoading(true)
        try {
            const data = await sprintsApi.list()
            setSprints(data)
            if (data.length > 0) {
                await loadSprintDetails(data[0])
            }
        } catch (err) {
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    const loadSprintDetails = async (sprint: Sprint) => {
        try {
            const detail = await sprintsApi.getById(String(sprint.id))
            setSelectedSprint(detail)
            setBacklogItems(detail.items || [])
        } catch (err) {
            console.error(err)
        }
    }

    const handleCreateSprint = async () => {
        if (!newSprint.name || !newSprint.start_date || !newSprint.end_date) return
        try {
            const created = await sprintsApi.create(newSprint)
            setShowNewSprint(false)
            setNewSprint({ name: '', goal: '', start_date: '', end_date: '' })
            await loadSprints()
            await loadSprintDetails(created)
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata')
        }
    }

    const handleCreateItem = async () => {
        if (!newItem.title) return
        try {
            await sprintsApi.createBacklogItem({
                ...newItem,
                sprint_id: selectedSprint?.id,
            })
            setShowNewItem(false)
            setNewItem({ title: '', description: '', story_points: 3, priority: 'medium', column: 'backlog' })
            if (selectedSprint) await loadSprintDetails(selectedSprint)
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata')
        }
    }

    const handleMoveItem = async (itemId: number, newColumn: string) => {
        try {
            await sprintsApi.moveBacklogItem(String(itemId), newColumn)
            if (selectedSprint) await loadSprintDetails(selectedSprint)
        } catch (err) {
            console.error(err)
        }
    }

    const handleDeleteItem = async (itemId: number) => {
        try {
            await sprintsApi.deleteBacklogItem(String(itemId))
            if (selectedSprint) await loadSprintDetails(selectedSprint)
        } catch (err) {
            console.error(err)
        }
    }

    const handleDeleteSprint = async (sprintId: number) => {
        try {
            await sprintsApi.delete(String(sprintId))
            setSelectedSprint(null)
            loadSprints()
        } catch (err) {
            console.error(err)
        }
    }

    const handleEstimate = async () => {
        if (!newItem.title) return
        try {
            const est = await sprintsApi.estimate(newItem.title, newItem.description)
            setEstimation(est)
            // Find closest valid story point option to the AI estimate
            const estimated = est.estimated_points
            const closest = STORY_POINT_OPTIONS.reduce((prev, curr) =>
                Math.abs(curr - estimated) < Math.abs(prev - estimated) ? curr : prev
            )
            setNewItem({ ...newItem, story_points: closest })
        } catch (err) {
            console.error(err)
        }
    }

    const handleUpdateSprintStatus = async (status: string) => {
        if (!selectedSprint) return
        try {
            await sprintsApi.update(String(selectedSprint.id), { status })
            loadSprints()
            if (selectedSprint) await loadSprintDetails(selectedSprint)
        } catch (err) {
            console.error(err)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <GitBranch className="text-violet-500" size={28} />
                        Sprint Planlama
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Agile sprint yönetimi ve Kanban board</p>
                </div>
                <button
                    onClick={() => setShowNewSprint(true)}
                    className="px-4 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition flex items-center gap-2"
                >
                    <Plus size={16} />
                    Yeni Sprint
                </button>
            </div>

            {/* Sprint Selector */}
            <div className="flex gap-3 overflow-x-auto pb-2">
                {sprints.map(sprint => (
                    <button
                        key={sprint.id}
                        onClick={() => loadSprintDetails(sprint)}
                        className={`px-4 py-3 rounded-xl border text-left whitespace-nowrap transition min-w-[200px] ${
                            selectedSprint?.id === sprint.id
                                ? 'bg-violet-50 dark:bg-violet-900/20 border-violet-300 dark:border-violet-700'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-violet-200 dark:hover:border-violet-600'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <span className="font-medium text-sm text-slate-900 dark:text-white">{sprint.name}</span>
                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                                sprint.status === 'active' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                : sprint.status === 'completed' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}>
                                {sprint.status === 'active' ? 'Aktif' : sprint.status === 'completed' ? 'Bitti' : 'Planlama'}
                            </span>
                        </div>
                        <p className="text-xs text-slate-400">{sprint.start_date} → {sprint.end_date}</p>
                    </button>
                ))}
                {sprints.length === 0 && (
                    <p className="text-slate-400 text-sm">Henüz sprint oluşturulmamış</p>
                )}
            </div>

            {/* Sprint Details */}
            {selectedSprint && (
                <>
                    {/* Sprint Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-violet-50 dark:bg-violet-900/30 rounded-lg">
                                    <Target className="text-violet-600 dark:text-violet-400" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Toplam SP</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{selectedSprint.total_points ?? 0}</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                                    <TrendingUp className="text-green-600 dark:text-green-400" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Tamamlanan</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{selectedSprint.completed_points ?? 0} SP</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                                    <Zap className="text-blue-600 dark:text-blue-400" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">İlerleme</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{selectedSprint.progress ?? 0}%</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                                    <Calendar className="text-amber-600 dark:text-amber-400" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Öğe Sayısı</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{selectedSprint.items_count ?? 0}</p>
                        </div>
                    </div>

                    {/* Sprint Actions */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setShowNewItem(true)}
                            className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition flex items-center gap-2 text-sm"
                        >
                            <Plus size={14} />
                            Yeni Öğe
                        </button>
                        {selectedSprint.status === 'planning' && (
                            <button
                                onClick={() => handleUpdateSprintStatus('active')}
                                className="px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition text-sm"
                            >
                                Sprint Başlat
                            </button>
                        )}
                        {selectedSprint.status === 'active' && (
                            <button
                                onClick={() => handleUpdateSprintStatus('completed')}
                                className="px-4 py-2 bg-amber-600 text-white rounded-xl hover:bg-amber-700 transition text-sm"
                            >
                                Sprint Tamamla
                            </button>
                        )}
                        <button
                            onClick={() => handleDeleteSprint(selectedSprint.id)}
                            className="px-4 py-2 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition text-sm ml-auto"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>

                    {/* Kanban Board */}
                    <div className="grid grid-cols-5 gap-4 min-h-[400px]">
                        {COLUMNS.map(col => {
                            const items = backlogItems.filter(b => b.column === col.id)
                            return (
                                <div key={col.id} className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-3">
                                    <div className="flex items-center gap-2 mb-3 px-1">
                                        <div className={`w-2 h-2 rounded-full ${col.color}`} />
                                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{col.label}</span>
                                        <span className="ml-auto text-xs text-slate-400 bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 rounded-full">
                                            {items.length}
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        {items.map(item => (
                                            <div key={item.id} className="bg-white dark:bg-slate-800 rounded-xl p-3 border border-slate-200 dark:border-slate-700 hover:shadow-md transition group">
                                                <div className="flex items-start justify-between mb-2">
                                                    <p className="text-sm font-medium text-slate-900 dark:text-white leading-tight">{item.title}</p>
                                                    <button
                                                        onClick={() => handleDeleteItem(item.id)}
                                                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition"
                                                    >
                                                        <X size={12} />
                                                    </button>
                                                </div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    {item.story_points && (
                                                        <span className="px-1.5 py-0.5 bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 text-[10px] font-bold rounded">
                                                            {item.story_points} SP
                                                        </span>
                                                    )}
                                                    <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${PRIORITY_COLORS[item.priority] || PRIORITY_COLORS.medium}`}>
                                                        {item.priority}
                                                    </span>
                                                </div>
                                                {/* Move buttons */}
                                                <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition">
                                                    {COLUMNS.filter(c => c.id !== col.id).map(c => (
                                                        <button
                                                            key={c.id}
                                                            onClick={() => handleMoveItem(item.id, c.id)}
                                                            className="text-[9px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded hover:bg-blue-100 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition"
                                                        >
                                                            {c.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </>
            )}

            {/* New Sprint Modal */}
            {showNewSprint && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNewSprint(false)}>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Yeni Sprint Oluştur</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Sprint Adı</label>
                                <input type="text" value={newSprint.name} onChange={e => setNewSprint({ ...newSprint, name: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-500"
                                    placeholder="Sprint 1" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Hedef</label>
                                <input type="text" value={newSprint.goal} onChange={e => setNewSprint({ ...newSprint, goal: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-500"
                                    placeholder="Bu sprintin hedefi..." />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Başlangıç</label>
                                    <input type="date" value={newSprint.start_date} onChange={e => setNewSprint({ ...newSprint, start_date: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Bitiş</label>
                                    <input type="date" value={newSprint.end_date} onChange={e => setNewSprint({ ...newSprint, end_date: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-500" />
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setShowNewSprint(false)} className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition">İptal</button>
                            <button onClick={handleCreateSprint} className="flex-1 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition">Oluştur</button>
                        </div>
                    </div>
                </div>
            )}

            {/* New Backlog Item Modal */}
            {showNewItem && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => { setShowNewItem(false); setEstimation(null) }}>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Yeni Backlog Öğesi</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Başlık</label>
                                <input type="text" value={newItem.title} onChange={e => setNewItem({ ...newItem, title: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="Kullanıcı giriş sayfası refactor..." />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Açıklama</label>
                                <textarea value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 h-20 resize-none"
                                    placeholder="Detaylı açıklama..." />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Story Points</label>
                                    <div className="flex items-center gap-2">
                                        <select value={newItem.story_points} onChange={e => setNewItem({ ...newItem, story_points: parseInt(e.target.value) })}
                                            className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
                                            {STORY_POINT_OPTIONS.map(p => (
                                                <option key={p} value={p}>{p}</option>
                                            ))}
                                        </select>
                                        <button
                                            onClick={handleEstimate}
                                            className="p-2 bg-purple-50 dark:bg-purple-900/30 rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/50 transition"
                                            title="AI Tahmin"
                                        >
                                            <Brain size={18} className="text-purple-600 dark:text-purple-400" />
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Öncelik</label>
                                    <select value={newItem.priority} onChange={e => setNewItem({ ...newItem, priority: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500">
                                        <option value="low">Düşük</option>
                                        <option value="medium">Orta</option>
                                        <option value="high">Yüksek</option>
                                        <option value="urgent">Acil</option>
                                    </select>
                                </div>
                            </div>
                            {estimation && (
                                <div className="p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-xl">
                                    <p className="text-sm font-medium text-purple-800 dark:text-purple-300 flex items-center gap-1">
                                        <Brain size={14} />
                                        AI Tahmini: {estimation.estimated_points} SP (Güven: %{Math.round(estimation.confidence * 100)})
                                    </p>
                                    <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">{estimation.reasoning}</p>
                                </div>
                            )}
                        </div>
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => { setShowNewItem(false); setEstimation(null) }} className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition">İptal</button>
                            <button onClick={handleCreateItem} className="flex-1 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition">Ekle</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
