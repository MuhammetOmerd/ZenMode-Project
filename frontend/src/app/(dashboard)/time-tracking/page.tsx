'use client'

import { useEffect, useState, useRef } from 'react'
import { timeTrackingApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import {
    Clock, Play, Square, Plus, AlertTriangle, TrendingUp,
    Calendar, BarChart3, Trash2,
} from 'lucide-react'

interface TimeEntry {
    id: number
    user_id: string
    task_id: string
    task_title: string
    start_time: string | null
    end_time: string | null
    duration_minutes: number
    is_running: boolean
    notes: string
    date: string
    elapsed_minutes?: number
}

interface WeeklyReport {
    user_id: string
    week_start: string
    total_hours: number
    total_minutes: number
    today_hours: number
    daily_totals: Record<string, number>
    task_breakdown: { task_id: string; task_title: string; total_minutes: number; entries_count: number }[]
    entries_count: number
    warnings: { type: string; severity: string; message: string; hours: number; limit: number }[]
    daily_limit: number
    weekly_limit: number
}

export default function TimeTrackingPage() {
    const { user } = useAuthStore()
    const [entries, setEntries] = useState<TimeEntry[]>([])
    const [activeTimer, setActiveTimer] = useState<{ active: boolean; timer: TimeEntry | null }>({ active: false, timer: null })
    const [report, setReport] = useState<WeeklyReport | null>(null)
    const [loading, setLoading] = useState(true)
    const [elapsed, setElapsed] = useState(0)
    const [showManual, setShowManual] = useState(false)
    const [manualData, setManualData] = useState({ task_id: '', task_title: '', duration_minutes: 30, notes: '' })
    const [activeTab, setActiveTab] = useState<'timer' | 'history' | 'report'>('timer')
    const intervalRef = useRef<NodeJS.Timeout | null>(null)

    const userId = user?.id || 'current'

    const loadCancelledRef = useRef<boolean>(false)

    useEffect(() => {
        loadCancelledRef.current = false
        loadData()
        return () => {
            loadCancelledRef.current = true
            if (intervalRef.current) clearInterval(intervalRef.current)
        }
    }, [userId])

    // ESC key closes the manual entry modal
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowManual(false) }
        document.addEventListener('keydown', handler)
        return () => document.removeEventListener('keydown', handler)
    }, [])

    useEffect(() => {
        if (activeTimer.active && activeTimer.timer) {
            intervalRef.current = setInterval(() => {
                const start = new Date(activeTimer.timer!.start_time!).getTime()
                const now = Date.now()
                setElapsed(Math.floor((now - start) / 1000))
            }, 1000)
        } else {
            if (intervalRef.current) clearInterval(intervalRef.current)
            setElapsed(0)
        }
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current)
        }
    }, [activeTimer])

    const loadData = async () => {
        setLoading(true)
        try {
            const [activeData, entriesData, reportData] = await Promise.all([
                timeTrackingApi.getActive(userId),
                timeTrackingApi.getUserEntries(userId, 7),
                timeTrackingApi.weeklyReport(userId),
            ])
            if (loadCancelledRef.current) return
            setActiveTimer(activeData)
            setEntries(entriesData)
            setReport(reportData)
        } catch (err) {
            if (loadCancelledRef.current) return
            if (process.env.NODE_ENV !== 'production') {
                console.error('[TimeTracking] Failed to load data:', err)
            }
        } finally {
            if (!loadCancelledRef.current) setLoading(false)
        }
    }

    const handleStart = async () => {
        const taskTitle = prompt('Görev adını girin:')
        if (!taskTitle) return
        try {
            await timeTrackingApi.start({
                user_id: userId,
                task_id: `task-${Date.now()}`,
                task_title: taskTitle,
            })
            loadData()
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata oluştu')
        }
    }

    const handleStop = async () => {
        if (!activeTimer.timer) return
        try {
            await timeTrackingApi.stop({
                user_id: userId,
                task_id: activeTimer.timer.task_id,
            })
            loadData()
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata oluştu')
        }
    }

    const handleManualAdd = async () => {
        if (!manualData.task_title) return
        try {
            await timeTrackingApi.addManual({
                user_id: userId,
                task_id: `manual-${Date.now()}`,
                task_title: manualData.task_title,
                duration_minutes: manualData.duration_minutes,
                notes: manualData.notes,
            })
            setShowManual(false)
            setManualData({ task_id: '', task_title: '', duration_minutes: 30, notes: '' })
            loadData()
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata oluştu')
        }
    }

    const handleDelete = async (entryId: number) => {
        try {
            await timeTrackingApi.delete(String(entryId))
            loadData()
        } catch (err) {
            if (process.env.NODE_ENV !== 'production') {
                console.error('[TimeTracking] Failed to delete entry:', err)
            }
        }
    }

    const formatDuration = (seconds: number) => {
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        const s = seconds % 60
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    }

    const formatMinutes = (mins: number) => {
        const h = Math.floor(mins / 60)
        const m = Math.round(mins % 60)
        return h > 0 ? `${h}s ${m}dk` : `${m}dk`
    }

    const DAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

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
                        <Clock className="text-blue-500" size={28} />
                        Zaman Takibi
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Görevlerinize harcadığınız zamanı takip edin</p>
                </div>
                <button
                    onClick={() => setShowManual(true)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-600 transition flex items-center gap-2"
                >
                    <Plus size={16} />
                    Manuel Giriş
                </button>
            </div>

            {/* Real-time overwork warning banner based on today's hours */}
            {report && (() => {
                const todayHours = report.today_hours ?? 0
                const dailyLimit = report.daily_limit ?? 9
                const warningThreshold = dailyLimit * 0.85 // 85% = ~7.65h for 9h limit
                if (todayHours >= dailyLimit) {
                    return (
                        <div className="p-4 rounded-xl flex items-center gap-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300">
                            <AlertTriangle size={20} className="shrink-0" />
                            <div>
                                <span className="text-sm font-semibold block">Günlük limit aşıldı!</span>
                                <span className="text-xs">Bugün {todayHours}s çalıştınız (limit: {dailyLimit}s). Mola vermenizi öneririz.</span>
                            </div>
                        </div>
                    )
                } else if (todayHours >= warningThreshold) {
                    return (
                        <div className="p-4 rounded-xl flex items-center gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                            <AlertTriangle size={20} className="shrink-0" />
                            <div>
                                <span className="text-sm font-semibold block">Günlük limite yaklaşıyorsunuz</span>
                                <span className="text-xs">Bugün {todayHours}s çalıştınız. Kalan: {(dailyLimit - todayHours).toFixed(1)}s</span>
                            </div>
                        </div>
                    )
                }
                return null
            })()}

            {/* Existing API warnings */}
            {report?.warnings && report.warnings.length > 0 && (
                <div className="space-y-2">
                    {report.warnings.map((w, i) => (
                        <div
                            key={i}
                            className={`p-4 rounded-xl flex items-center gap-3 ${
                                w.severity === 'critical'
                                    ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
                                    : 'bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                            }`}
                        >
                            <AlertTriangle size={20} />
                            <span className="text-sm font-medium">{w.message}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Timer Card */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center">
                <div className="text-6xl font-mono font-bold text-slate-900 dark:text-white mb-2">
                    {activeTimer.active ? formatDuration(elapsed) : '00:00:00'}
                </div>
                {activeTimer.active && activeTimer.timer && (
                    <p className="text-slate-500 dark:text-slate-400 mb-4">{activeTimer.timer.task_title}</p>
                )}
                <div className="flex justify-center gap-4 mt-6">
                    {!activeTimer.active ? (
                        <button
                            onClick={handleStart}
                            className="px-8 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition flex items-center gap-2 text-lg font-medium"
                        >
                            <Play size={20} />
                            Başlat
                        </button>
                    ) : (
                        <button
                            onClick={handleStop}
                            className="px-8 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition flex items-center gap-2 text-lg font-medium"
                        >
                            <Square size={20} />
                            Durdur
                        </button>
                    )}
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                            <Calendar className="text-blue-600 dark:text-blue-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Bugün</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{report?.today_hours ?? 0}s</p>
                    <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full">
                        <div
                            className={`h-full rounded-full transition-all ${
                                (report?.today_hours ?? 0) >= (report?.daily_limit ?? 9)
                                    ? 'bg-red-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${Math.min(100, ((report?.today_hours ?? 0) / (report?.daily_limit ?? 9)) * 100)}%` }}
                        />
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                            <TrendingUp className="text-green-600 dark:text-green-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Bu Hafta</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{report?.total_hours ?? 0}s</p>
                    <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full">
                        <div
                            className={`h-full rounded-full transition-all ${
                                (report?.total_hours ?? 0) >= (report?.weekly_limit ?? 45)
                                    ? 'bg-red-500' : 'bg-green-500'
                            }`}
                            style={{ width: `${Math.min(100, ((report?.total_hours ?? 0) / (report?.weekly_limit ?? 45)) * 100)}%` }}
                        />
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-purple-50 dark:bg-purple-900/30 rounded-lg">
                            <BarChart3 className="text-purple-600 dark:text-purple-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Kayıt Sayısı</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{report?.entries_count ?? 0}</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
                {[
                    { key: 'timer' as const, label: 'Günlük Grafik' },
                    { key: 'history' as const, label: 'Geçmiş' },
                    { key: 'report' as const, label: 'Görev Dağılımı' },
                ].map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                            activeTab === tab.key
                                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Daily Chart */}
            {activeTab === 'timer' && report && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Bu Hafta Günlük Çalışma</h3>
                    <div className="flex items-end gap-3 h-48">
                        {Object.entries(report.daily_totals).map(([date, hours], i) => {
                            const pct = Math.min(100, (hours / (report.daily_limit || 9)) * 100)
                            const isOverwork = hours >= (report.daily_limit || 9)
                            return (
                                <div key={date} className="flex-1 flex flex-col items-center">
                                    <span className="text-xs text-slate-400 mb-1">{hours}s</span>
                                    <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-t-lg relative" style={{ height: '160px' }}>
                                        <div
                                            className={`absolute bottom-0 w-full rounded-t-lg transition-all ${
                                                isOverwork ? 'bg-red-500' : 'bg-blue-500'
                                            }`}
                                            style={{ height: `${pct}%` }}
                                        />
                                    </div>
                                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                        {DAYS_TR[i] || date.slice(5)}
                                    </span>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* History */}
            {activeTab === 'history' && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
                    {entries.length > 0 ? entries.map(entry => (
                        <div key={entry.id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                            <div>
                                <p className="font-medium text-slate-900 dark:text-white">{entry.task_title || 'Adsız görev'}</p>
                                <p className="text-xs text-slate-400">{entry.date} | {formatMinutes(entry.duration_minutes)}</p>
                                {entry.notes && <p className="text-xs text-slate-400 mt-0.5">{entry.notes}</p>}
                            </div>
                            <button
                                onClick={() => handleDelete(entry.id)}
                                className="p-2 text-slate-400 hover:text-red-500 transition"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    )) : (
                        <div className="p-8 text-center text-slate-400">
                            Henüz zaman kaydı yok
                        </div>
                    )}
                </div>
            )}

            {/* Task Breakdown */}
            {activeTab === 'report' && report && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Görev Bazlı Harcanan Süre</h3>
                    {report.task_breakdown.length > 0 ? (
                        <div className="space-y-3">
                            {report.task_breakdown.map(task => {
                                const pct = report.total_minutes > 0
                                    ? Math.round((task.total_minutes / report.total_minutes) * 100) : 0
                                return (
                                    <div key={task.task_id}>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-slate-700 dark:text-slate-300">{task.task_title || task.task_id}</span>
                                            <span className="text-slate-500 dark:text-slate-400">{formatMinutes(task.total_minutes)} ({pct}%)</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full">
                                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        <p className="text-sm text-slate-400">Bu hafta henüz kayıt yok</p>
                    )}
                </div>
            )}

            {/* Manual Entry Modal */}
            {showManual && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowManual(false)}>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Manuel Zaman Girişi</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Görev Adı</label>
                                <input
                                    type="text"
                                    value={manualData.task_title}
                                    onChange={e => setManualData({ ...manualData, task_title: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="Hangi görev üzerinde çalıştınız?"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Süre (dakika)</label>
                                <input
                                    type="number"
                                    min={1}
                                    max={1440}
                                    value={manualData.duration_minutes}
                                    onChange={e => setManualData({ ...manualData, duration_minutes: parseInt(e.target.value) || 30 })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Not</label>
                                <input
                                    type="text"
                                    value={manualData.notes}
                                    onChange={e => setManualData({ ...manualData, notes: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="Opsiyonel not..."
                                />
                            </div>
                        </div>
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setShowManual(false)} className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition">İptal</button>
                            <button onClick={handleManualAdd} className="flex-1 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition">Kaydet</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
