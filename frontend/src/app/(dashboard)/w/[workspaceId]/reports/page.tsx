'use client'

import { useState, useEffect } from 'react'
import {
    BarChart2, TrendingUp, CheckCircle2, Clock, Users,
    AlertTriangle, Loader2, ChevronDown, Star, Zap,
    Activity, GitBranch, Calendar,
} from 'lucide-react'
import { tasksApi, sprintsApi, teamsApi } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useAuthStore } from '@/stores/auth-store'

interface WeekData {
    week: string
    completed: number
    created: number
    points: number
}

function SimpleBar({ value, max, color }: { value: number; max: number; color: string }) {
    const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
    return (
        <div className="flex items-center gap-2">
            <div className="flex-1 h-4 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 w-6 text-right">{value}</span>
        </div>
    )
}

export default function ReportsPage() {
    const { activeWorkspace } = useWorkspaceStore()
    const { user } = useAuthStore()
    const teamId = activeWorkspace?.id || ''

    const [loading, setLoading] = useState(true)
    const [period, setPeriod] = useState<'week' | 'month'>('week')
    const [tasks, setTasks] = useState<any[]>([])
    const [sprints, setSprints] = useState<any[]>([])
    const [members, setMembers] = useState<any[]>([])

    useEffect(() => {
        loadData()
    }, [teamId])

    const loadData = async () => {
        setLoading(true)
        try {
            const [taskRes, sprintRes, memberRes] = await Promise.allSettled([
                tasksApi.list(teamId, { limit: 500 }),
                sprintsApi.list(teamId),
                teamsApi.getMembers(teamId),
            ])
            const rawTasks = taskRes.status === 'fulfilled' ? (taskRes.value?.tasks || taskRes.value || []) : []
            const rawSprints = sprintRes.status === 'fulfilled' ? (Array.isArray(sprintRes.value) ? sprintRes.value : []) : []
            const rawMembers = memberRes.status === 'fulfilled' ? (Array.isArray(memberRes.value) ? memberRes.value : []) : []
            setTasks(rawTasks)
            setSprints(rawSprints)
            setMembers(rawMembers)
        } finally {
            setLoading(false)
        }
    }

    // Computed stats
    const now = new Date()
    const periodDays = period === 'week' ? 7 : 30
    const periodStart = new Date(now.getTime() - periodDays * 86400000)

    const periodTasks = tasks.filter(t => new Date(t.created_at) >= periodStart)
    const completedTasks = tasks.filter(t =>
        t.status === 'completed' || (t.column_id && ['done', 'completed'].some(s => t.column_id.toLowerCase().includes(s)))
    )
    const completedInPeriod = periodTasks.filter(t =>
        t.status === 'completed' || (t.completed_at && new Date(t.completed_at) >= periodStart)
    )

    const totalPoints = tasks.reduce((sum: number, t: any) => sum + (t.points || 0), 0)
    const completedPoints = completedTasks.reduce((sum: number, t: any) => sum + (t.points || 0), 0)

    const activeSprints = sprints.filter((s: any) => s.status === 'active')
    const completedSprints = sprints.filter((s: any) => s.status === 'completed')

    const priorityBreakdown = {
        urgent: tasks.filter((t: any) => t.priority === 'urgent').length,
        high: tasks.filter((t: any) => t.priority === 'high').length,
        medium: tasks.filter((t: any) => t.priority === 'medium').length,
        low: tasks.filter((t: any) => t.priority === 'low').length,
    }
    const maxPriority = Math.max(...Object.values(priorityBreakdown))

    // Build weekly chart data (last 8 weeks)
    const weeklyData: WeekData[] = Array.from({ length: 8 }, (_, i) => {
        const weekEnd = new Date(now.getTime() - i * 7 * 86400000)
        const weekStart = new Date(weekEnd.getTime() - 7 * 86400000)
        const weekLabel = `${weekStart.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`
        const weekTasks = tasks.filter((t: any) => {
            const d = new Date(t.created_at)
            return d >= weekStart && d <= weekEnd
        })
        const weekCompleted = tasks.filter((t: any) => {
            if (!t.completed_at) return false
            const d = new Date(t.completed_at)
            return d >= weekStart && d <= weekEnd
        })
        return {
            week: weekLabel,
            created: weekTasks.length,
            completed: weekCompleted.length,
            points: weekTasks.reduce((s: number, t: any) => s + (t.points || 0), 0),
        }
    }).reverse()

    const maxWeekly = Math.max(...weeklyData.map(w => Math.max(w.created, w.completed)), 1)

    // Completion rate
    const completionRate = tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 size={24} className="animate-spin text-blue-500" />
            </div>
        )
    }

    return (
        <div className="max-w-5xl space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <BarChart2 size={22} className="text-blue-500" /> Raporlama Paneli
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Ekip performansı ve proje metrikleri
                    </p>
                </div>
                <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    {(['week', 'month'] as const).map(p => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all ${
                                period === p
                                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                            }`}
                        >
                            {p === 'week' ? 'Bu Hafta' : 'Bu Ay'}
                        </button>
                    ))}
                </div>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Toplam Görev', value: tasks.length, sub: `${periodTasks.length} bu ${period === 'week' ? 'hafta' : 'ay'}`, icon: <CheckCircle2 size={18} />, color: 'bg-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700' },
                    { label: 'Tamamlandı', value: completedTasks.length, sub: `${completionRate}% oran`, icon: <TrendingUp size={18} />, color: 'bg-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700' },
                    { label: 'Toplam Puan', value: totalPoints, sub: `${completedPoints} kazanıldı`, icon: <Zap size={18} />, color: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700' },
                    { label: 'Sprint', value: sprints.length, sub: `${activeSprints.length} aktif`, icon: <GitBranch size={18} />, color: 'bg-violet-500', bg: 'bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700' },
                ].map(card => (
                    <div key={card.label} className={`rounded-2xl border p-4 ${card.bg}`}>
                        <div className={`w-8 h-8 rounded-xl ${card.color} text-white flex items-center justify-center mb-3`}>
                            {card.icon}
                        </div>
                        <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{card.value}</div>
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">{card.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{card.sub}</div>
                    </div>
                ))}
            </div>

            {/* Weekly chart + priority breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Weekly activity */}
                <div className="md:col-span-2 bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                        <Activity size={14} /> Haftalık Aktivite (Son 8 Hafta)
                    </h3>
                    <div className="space-y-3">
                        {weeklyData.map((w, i) => (
                            <div key={i}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-[10px] text-slate-400 w-20">{w.week}</span>
                                    <div className="flex gap-3 text-[10px] text-slate-400">
                                        <span className="text-blue-500">+{w.created} oluştu</span>
                                        <span className="text-emerald-500">✓{w.completed} bitti</span>
                                    </div>
                                </div>
                                <div className="relative h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                    <div
                                        className="absolute top-0 left-0 h-full bg-blue-200 dark:bg-blue-900/60 rounded-full"
                                        style={{ width: `${(w.created / maxWeekly) * 100}%` }}
                                    />
                                    <div
                                        className="absolute top-0 left-0 h-full bg-emerald-500 rounded-full"
                                        style={{ width: `${(w.completed / maxWeekly) * 100}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-4 mt-4 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1"><span className="w-3 h-2 bg-blue-200 rounded-full inline-block" /> Oluşturulan</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-2 bg-emerald-500 rounded-full inline-block" /> Tamamlanan</span>
                    </div>
                </div>

                {/* Priority breakdown */}
                <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                        <AlertTriangle size={14} /> Öncelik Dağılımı
                    </h3>
                    <div className="space-y-3">
                        <div>
                            <div className="flex justify-between text-[11px] text-red-600 font-medium mb-1">
                                <span>🔴 Acil</span>
                            </div>
                            <SimpleBar value={priorityBreakdown.urgent} max={maxPriority} color="bg-red-500" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] text-orange-600 font-medium mb-1">
                                <span>🟠 Yüksek</span>
                            </div>
                            <SimpleBar value={priorityBreakdown.high} max={maxPriority} color="bg-orange-500" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] text-amber-600 font-medium mb-1">
                                <span>🟡 Orta</span>
                            </div>
                            <SimpleBar value={priorityBreakdown.medium} max={maxPriority} color="bg-amber-500" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] text-blue-600 font-medium mb-1">
                                <span>🔵 Düşük</span>
                            </div>
                            <SimpleBar value={priorityBreakdown.low} max={maxPriority} color="bg-blue-500" />
                        </div>
                    </div>

                    {/* Completion rate donut */}
                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">Tamamlanma Oranı</p>
                        <div className="flex items-center gap-3">
                            <div className="relative w-14 h-14">
                                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3" />
                                    <circle
                                        cx="18" cy="18" r="15.9" fill="none"
                                        stroke="#10b981" strokeWidth="3"
                                        strokeDasharray={`${completionRate} ${100 - completionRate}`}
                                        strokeLinecap="round"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-emerald-600">
                                    {completionRate}%
                                </div>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                <p><strong className="text-slate-700 dark:text-slate-300">{completedTasks.length}</strong> tamamlandı</p>
                                <p><strong className="text-slate-700 dark:text-slate-300">{tasks.length - completedTasks.length}</strong> devam ediyor</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sprint summary */}
            {sprints.length > 0 && (
                <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                        <GitBranch size={14} /> Sprint Özeti
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {sprints.slice(0, 6).map((s: any) => {
                            const start = new Date(s.start_date)
                            const end = new Date(s.end_date)
                            const total = (end.getTime() - start.getTime()) / 86400000
                            const elapsed = (Date.now() - start.getTime()) / 86400000
                            const progress = Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)))
                            return (
                                <div key={s.id} className="p-3 rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-300 truncate">{s.name}</span>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            s.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                                            s.status === 'completed' ? 'bg-slate-200 text-slate-600' :
                                            'bg-amber-100 text-amber-700'
                                        }`}>
                                            {s.status === 'active' ? 'Aktif' : s.status === 'completed' ? 'Bitti' : 'Planlı'}
                                        </span>
                                    </div>
                                    <div className="h-1.5 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                                        <div className="h-full bg-blue-500 rounded-full" style={{ width: `${progress}%` }} />
                                    </div>
                                    <div className="flex justify-between mt-1 text-[10px] text-slate-400">
                                        <span>{start.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}</span>
                                        <span>{progress}%</span>
                                        <span>{end.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}</span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* Team members workload */}
            {members.length > 0 && (
                <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
                        <Users size={14} /> Ekip Üyeleri ({members.length})
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {members.map((m: any) => {
                            const name = m.full_name || m.user?.full_name || 'Kullanıcı'
                            const role = m.role || 'member'
                            return (
                                <div key={m.user_id || m.id} className="flex items-center gap-2 p-3 rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30">
                                    <div className="w-8 h-8 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 text-[11px] font-bold shrink-0">
                                        {name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[12px] font-medium text-slate-700 dark:text-slate-300 truncate">{name}</p>
                                        <p className="text-[10px] text-slate-400 capitalize">{role}</p>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}
        </div>
    )
}
