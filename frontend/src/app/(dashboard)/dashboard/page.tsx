'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Plus, ArrowRight, AlertTriangle,
    Zap, Users, Bell, X, Folder, Crown,
    ShieldCheck, User, Calendar, Briefcase,
    Timer, Clock,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { tasksApi, dashboardApi, activityApi, notificationsApi, teamsApi, api, MyDayData, ActivityLogEntry, TeamDetail, TeamMember, TaskStats } from '@/lib/api'
import dynamic from 'next/dynamic'
import { DashboardSkeleton } from '@/components/ui/skeleton'

const MyDaySection = dynamic(
    () => import('@/components/dashboard/MyDaySection').then(m => ({ default: m.MyDaySection })),
    { loading: () => <DashboardSkeleton />, ssr: false }
)

const WS_COLORS = [
    'bg-blue-500', 'bg-violet-500', 'bg-emerald-500',
    'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500',
]
const WS_COLORS_HEX = [
    '#3b82f6', '#8b5cf6', '#10b981',
    '#f59e0b', '#f43f5e', '#06b6d4', '#6366f1',
]
function djb2(str: string): number {
    let hash = 5381
    for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
    return Math.abs(hash)
}
function wsColorIdx(name: string) { return djb2(name) % WS_COLORS.length }
function wsColor(name: string) { return WS_COLORS[wsColorIdx(name)] }
function wsColorHex(name: string) { return WS_COLORS_HEX[wsColorIdx(name)] }

function wsRole(team: TeamDetail, userId: string | undefined): string {
    if (!userId) return 'member'
    if (team.owner_id === userId) return 'owner'
    const m = team.members?.find((m: TeamMember) => m.user_id === userId)
    return m?.role || 'member'
}
const ROLE_INFO: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    owner: { label: 'Sahip', color: 'text-amber-600 bg-amber-50 border-amber-200', icon: <Crown size={10} /> },
    admin: { label: 'Yönetici', color: 'text-blue-600 bg-blue-50 border-blue-200', icon: <ShieldCheck size={10} /> },
    member: { label: 'Üye', color: 'text-slate-600 bg-slate-50 border-slate-200', icon: <User size={10} /> },
}

// ── Timer Pill (header widget) ───────────────────────────────────────
function TimerPill({ time, wsPrefix }: { time: MyDayData['time'] | null; wsPrefix: string }) {
    const [elapsed, setElapsed] = useState('')

    useEffect(() => {
        if (!time?.active_entry) { setElapsed(''); return }
        const startTime = time.active_entry.start_time
        const tick = () => {
            const diff = Math.floor((Date.now() - new Date(startTime).getTime()) / 1000)
            const h = Math.floor(diff / 3600)
            const m = Math.floor((diff % 3600) / 60)
            const s = diff % 60
            const pad = (n: number) => String(n).padStart(2, '0')
            setElapsed(`${pad(h)}:${pad(m)}:${pad(s)}`)
        }
        tick()
        const id = setInterval(tick, 1000)
        return () => clearInterval(id)
    }, [time?.active_entry?.start_time])

    if (!time) return null

    const href = wsPrefix ? `${wsPrefix}/time-tracker` : '/workspaces'
    const todayMin = time.today_minutes
    const fmtMin = todayMin < 1 ? '0dk' : todayMin >= 60 ? `${Math.floor(todayMin / 60)}s ${Math.round(todayMin % 60)}dk` : `${Math.round(todayMin)}dk`

    return (
        <Link
            href={href}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                time.active_entry
                    ? 'bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 text-violet-600 dark:text-violet-400'
                    : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
        >
            {time.active_entry ? (
                <>
                    <div className="w-1.5 h-1.5 bg-violet-500 rounded-full animate-pulse" />
                    <span className="font-mono tabular-nums font-bold">{elapsed}</span>
                </>
            ) : (
                <>
                    <Clock size={11} />
                    <span>{fmtMin}</span>
                </>
            )}
        </Link>
    )
}
function timeAgo(d: string) {
    const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000)
    if (days === 0) return 'Bugün'
    if (days === 1) return 'Dün'
    if (days < 7) return `${days} gün önce`
    if (days < 30) return `${Math.floor(days / 7)} hafta önce`
    return `${Math.floor(days / 30)} ay önce`
}

interface DashboardData {
    summary: Record<string, unknown> | null
    stats: TaskStats | null
    activities: ActivityLogEntry[]
    unreadCount: number
    errors: { summary?: string; stats?: string; activities?: string; unreadCount?: string }
}



export default function DashboardPage() {
    const router = useRouter()
    const { user } = useAuthStore()
    const { activeWorkspace } = useWorkspaceStore()
    const wsPrefix = activeWorkspace ? `/w/${activeWorkspace.id}` : ''
    const [data, setData] = useState<DashboardData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [teams, setTeams] = useState<TeamDetail[]>([])
    const [selectedTeam, setSelectedTeam] = useState<TeamDetail | null>(null)
    const [myDay, setMyDay] = useState<MyDayData | null>(null)
    const [myDayLoading, setMyDayLoading] = useState(true)

    const fetchMyDay = async (teamId: string) => {
        if (!teamId) return
        try {
            const result = await dashboardApi.myDay(teamId)
            setMyDay(result)
        } catch { /* non-critical, silently skip */ }
        setMyDayLoading(false)
    }

    const handleMoodSubmit = async (score: number, note?: string) => {
        const teamId = activeWorkspace?.id || teams[0]?.id
        const userId = user?.id
        if (!userId || !teamId) return
        try {
            await api.post('/mood', {
                user_id: userId,
                score,
                note,
                team_id: teamId,
                date: new Date().toISOString().split('T')[0],
            })
            await fetchMyDay(teamId)
        } catch { /* ignore */ }
    }

    const fetchAll = useCallback(async (isInitial = false) => {
        if (!isInitial) setLoading(true)
        setError(null)

        const errors: DashboardData['errors'] = {}
        let summary: Record<string, unknown> | null = null
        let stats: TaskStats | null = null
        let activities: ActivityLogEntry[] = []
        let unreadCount = 0
        const teamId = activeWorkspace?.id || ''

        try { summary = teamId ? await dashboardApi.summary(teamId) : null } catch (e: any) { errors.summary = e?.message || 'Özet yüklenemedi' }
        try { stats = teamId ? await tasksApi.stats(teamId) : null } catch (e: any) { errors.stats = e?.message || 'Görev istatistikleri yüklenemedi' }
        try {
            const raw = teamId ? await activityApi.list(teamId, { limit: 6 }) : []
            activities = Array.isArray(raw) ? raw : []
        } catch (e: any) { errors.activities = e?.message || 'Aktiviteler yüklenemedi' }
        try {
            const unread = teamId ? await notificationsApi.unreadCount(teamId) : { count: 0 }
            unreadCount = unread?.count ?? 0
        } catch (e: any) { errors.unreadCount = e?.message || 'Bildirimler yüklenemedi' }

        let teamsList: TeamDetail[] = []
        try {
            teamsList = (await teamsApi.list()) as TeamDetail[]
            // Fetch detail (with members) for the active workspace or first team
            const detailId = activeWorkspace?.id || teamsList[0]?.id
            if (detailId) {
                try {
                    const detail = await teamsApi.getTeam(detailId)
                    // Merge detail into teamsList
                    teamsList = teamsList.map(t => t.id === detail.id ? detail : t)
                    if (!teamsList.find(t => t.id === detail.id)) teamsList.unshift(detail)
                } catch { /* ignore */ }
            }
        } catch { /* ignore */ }

        setTeams(teamsList)
        setData({ summary, stats, activities, unreadCount, errors })

        if (!summary && !stats && activities.length === 0 && unreadCount === 0 && Object.keys(errors).length === 4) {
            setError('Tüm veriler yüklenirken hata oluştu')
        }
        setLoading(false)

        const myDayTeamId = activeWorkspace?.id || teamsList[0]?.id
        if (myDayTeamId) fetchMyDay(myDayTeamId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeWorkspace?.id])

    useEffect(() => {
        fetchAll(true)
    }, [fetchAll])

    const today = new Date().toLocaleDateString('tr-TR', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    })

    if (loading) {
        return <DashboardSkeleton />
    }

    if (error) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle size={32} className="text-red-600 dark:text-red-400 mx-auto mb-3" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">{error}</p>
                    <button onClick={() => fetchAll()} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm hover:bg-violet-500 transition-colors">
                        Tekrar Dene
                    </button>
                </div>
            </div>
        )
    }

    const activities = data?.activities ?? []
    const unreadCount = data?.unreadCount ?? 0


    const activityCategoryStyle: Record<string, { bg: string; border: string; text: string }> = {
        task:    { bg: 'bg-blue-50 dark:bg-blue-900/20',    border: 'border-blue-200 dark:border-blue-700',    text: 'text-blue-600 dark:text-blue-400' },
        sprint:  { bg: 'bg-violet-50 dark:bg-violet-900/20',border: 'border-violet-200 dark:border-violet-700', text: 'text-violet-600 dark:text-violet-400' },
        column:  { bg: 'bg-cyan-50 dark:bg-cyan-900/20',    border: 'border-cyan-200 dark:border-cyan-700',    text: 'text-cyan-600 dark:text-cyan-400' },
        team:    { bg: 'bg-emerald-50 dark:bg-emerald-900/20',border:'border-emerald-200 dark:border-emerald-700',text:'text-emerald-600 dark:text-emerald-400' },
        user:    { bg: 'bg-indigo-50 dark:bg-indigo-900/20',border: 'border-indigo-200 dark:border-indigo-700', text: 'text-indigo-600 dark:text-indigo-400' },
        log:     { bg: 'bg-slate-50 dark:bg-slate-900/40',  border: 'border-slate-200 dark:border-slate-700',  text: 'text-slate-500 dark:text-slate-400' },
        mood:    { bg: 'bg-amber-50 dark:bg-amber-900/20',  border: 'border-amber-200 dark:border-amber-700',  text: 'text-amber-600 dark:text-amber-400' },
        ai:      { bg: 'bg-fuchsia-50 dark:bg-fuchsia-900/20',border:'border-fuchsia-200 dark:border-fuchsia-700',text:'text-fuchsia-600 dark:text-fuchsia-400'},
        risk:    { bg: 'bg-rose-50 dark:bg-rose-900/20',    border: 'border-rose-200 dark:border-rose-700',    text: 'text-rose-600 dark:text-rose-400' },
        reward:  { bg: 'bg-yellow-50 dark:bg-yellow-900/20',border: 'border-yellow-200 dark:border-yellow-700', text: 'text-yellow-600 dark:text-yellow-400' },
        time:    { bg: 'bg-teal-50 dark:bg-teal-900/20',    border: 'border-teal-200 dark:border-teal-700',    text: 'text-teal-600 dark:text-teal-400' },
        other:   { bg: 'bg-slate-50 dark:bg-slate-900/40',  border: 'border-slate-200 dark:border-slate-700',  text: 'text-slate-500 dark:text-slate-400' },
    }

    const formatActivityTime = (iso: string) => {
        const d = new Date(iso)
        const now = new Date()
        const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000)
        if (diffMin < 1)  return 'Az önce'
        if (diffMin < 60) return `${diffMin}dk önce`
        const diffH = Math.floor(diffMin / 60)
        if (diffH < 24)   return `${diffH}sa önce`
        const diffD = Math.floor(diffH / 24)
        if (diffD === 1)  return 'Dün'
        if (diffD < 7)    return `${diffD}g önce`
        return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
    }

    return (
        <div className="pb-4">
            <div className="space-y-6">
                {/* Header — kompakt */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                            Merhaba, {user?.full_name?.split(' ')[0] ?? 'Kullanıcı'} 👋
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5 capitalize">{today}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-blue-600 dark:text-blue-400 text-[11px] font-medium">
                                <Bell size={11} />
                                {unreadCount} bildirim
                            </div>
                        )}
                        {/* Timer Pill */}
                        <TimerPill time={myDay?.time ?? null} wsPrefix={wsPrefix} />
                        <Link
                            href={`${wsPrefix}/tasks`}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-violet-600 text-white rounded-lg text-xs font-medium hover:bg-violet-500 transition-all shadow-sm"
                        >
                            <Plus size={13} />
                            Yeni Görev
                        </Link>
                    </div>
                </div>

                {/* My Day — Bento Grid */}
                <MyDaySection
                    data={myDay}
                    loading={myDayLoading}
                    onMoodSubmit={handleMoodSubmit}
                    onTaskAdded={() => { const tid = activeWorkspace?.id ?? teams[0]?.id; if (tid) fetchMyDay(tid) }}
                    wsPrefix={wsPrefix}
                    userId={user?.id ?? ''}
                    teamId={activeWorkspace?.id ?? teams[0]?.id ?? ''}
                    teams={teams}
                />

                {/* Alt Bilgi Kartları — 3 sütun */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Takım Üyeleri */}
                    <div className="bg-white dark:bg-slate-800/80 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Users size={14} className="text-violet-500" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Takım</h3>
                            </div>
                            {teams[0] && (
                                <span className="text-[10px] px-2 py-0.5 bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 rounded-full font-medium">
                                    {teams[0].member_count ?? teams[0].members?.length ?? 0} üye
                                </span>
                            )}
                        </div>
                        {teams[0]?.members && teams[0].members.length > 0 ? (
                            <div className="space-y-2">
                                {teams[0].members.slice(0, 5).map((member, i) => {
                                    const initials = (member.full_name ?? member.email ?? '?').slice(0, 2).toUpperCase()
                                    const colors = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500']
                                    const roleBadge: Record<string, string> = {
                                        owner: '👑',
                                        admin: '⚡',
                                        member: '',
                                    }
                                    return (
                                        <div key={member.id ?? i} className="flex items-center gap-2.5">
                                            <div className={`w-7 h-7 ${colors[i % colors.length]} rounded-full flex items-center justify-center text-white text-[9px] font-bold shrink-0`}>
                                                {initials}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                                                    {member.full_name ?? member.email ?? 'Bilinmeyen'}
                                                </p>
                                            </div>
                                            {roleBadge[member.role] && (
                                                <span className="text-[11px] shrink-0">{roleBadge[member.role]}</span>
                                            )}
                                        </div>
                                    )
                                })}
                                {teams[0].members.length > 5 && (
                                    <p className="text-[10px] text-center text-slate-400 dark:text-slate-500 pt-1">
                                        +{teams[0].members.length - 5} kişi daha
                                    </p>
                                )}
                            </div>
                        ) : (
                            <div className="text-center py-4">
                                <Users size={18} className="text-slate-300 dark:text-slate-600 mx-auto mb-1.5" />
                                <p className="text-[11px] text-slate-400 dark:text-slate-500">Takım üyeleri yükleniyor</p>
                            </div>
                        )}
                    </div>

                    {/* Haftalık Mood Grafiği */}
                    <div className="bg-white dark:bg-slate-800/80 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-2 mb-4">
                            <Calendar size={14} className="text-emerald-500" />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Haftalık Mood</h3>
                        </div>
                        {myDay?.mood?.week ? (
                            <div className="space-y-3">
                                <div className="flex items-end justify-between gap-2 h-24">
                                    {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((day, i) => {
                                        const score = myDay.mood.week[i]
                                        const barH = score ? score * 18 : 4
                                        const barColor = score
                                            ? score >= 4 ? 'bg-emerald-400' : score >= 3 ? 'bg-amber-400' : 'bg-red-400'
                                            : 'bg-slate-200 dark:bg-slate-700'
                                        const emoji = score ? ['', '😫', '😟', '😐', '😊', '🤩'][score] : ''
                                        return (
                                            <div key={day} className="flex flex-col items-center gap-1 flex-1">
                                                {emoji && <span className="text-[10px]">{emoji}</span>}
                                                <motion.div
                                                    className={`w-full max-w-[24px] ${barColor} rounded-md`}
                                                    initial={{ height: 0 }}
                                                    animate={{ height: barH }}
                                                    transition={{ duration: 0.5, delay: i * 0.06 }}
                                                />
                                                <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">{day}</span>
                                            </div>
                                        )
                                    })}
                                </div>
                                {(() => {
                                    const filled = myDay.mood.week.filter((s): s is number => s !== null)
                                    if (filled.length === 0) return <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center">Henüz veri yok</p>
                                    const avg = (filled.reduce((a, b) => a + b, 0) / filled.length).toFixed(1)
                                    return (
                                        <p className="text-[10px] text-center text-slate-500 dark:text-slate-400">
                                            Ortalama: <span className="font-bold text-emerald-600 dark:text-emerald-400">{avg}/5</span> · {filled.length} gün kayıt
                                        </p>
                                    )
                                })()}
                            </div>
                        ) : (
                            <div className="text-center py-4">
                                <p className="text-[11px] text-slate-400 dark:text-slate-500">Mood verisi yükleniyor</p>
                            </div>
                        )}
                    </div>

                    {/* Streak & Motivasyon */}
                    <div className="bg-gradient-to-br from-orange-50 to-rose-50 dark:from-orange-950/30 dark:to-rose-950/20 p-5 rounded-2xl border border-orange-200/60 dark:border-orange-800/40">
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-lg">🔥</span>
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Streak & Motivasyon</h3>
                        </div>
                        {(() => {
                            // Streak hesapla: mood.week'ten ardışık dolu günler
                            const week = myDay?.mood?.week ?? []
                            let streak = 0
                            for (let i = week.length - 1; i >= 0; i--) {
                                if (week[i] !== null) streak++
                                else break
                            }
                            const todayTasks = myDay?.tasks?.completed ?? 0
                            const todayXP = myDay?.xp?.today_points ?? 0
                            const todayTime = myDay?.time?.today_minutes ?? 0

                            const tips = [
                                'Küçük adımlar büyük sonuçlar doğurur 🌱',
                                'Bugün %1 daha iyi ol, yarın farkı gör 📈',
                                'Odaklan & başar — sen yaparsın! 💪',
                                'Her görev tamamlandığında seviye atlıyorsun 🎮',
                                'Takım çalışması rüyaları gerçekleştirir 🤝',
                            ]
                            const tip = tips[new Date().getDay() % tips.length]

                            return (
                                <div className="space-y-3">
                                    {/* Streak */}
                                    <div className="flex items-center gap-3 bg-white/60 dark:bg-slate-800/40 rounded-xl p-3">
                                        <span className="text-2xl">🔥</span>
                                        <div>
                                            <p className="text-lg font-black text-orange-600 dark:text-orange-400">{streak} gün</p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">ardışık mood kaydı</p>
                                        </div>
                                    </div>

                                    {/* Bugünkü başarılar */}
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="text-center bg-white/50 dark:bg-slate-800/30 rounded-lg py-2">
                                            <p className="text-sm font-bold text-blue-600 dark:text-blue-400">{todayTasks}</p>
                                            <p className="text-[8px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">görev</p>
                                        </div>
                                        <div className="text-center bg-white/50 dark:bg-slate-800/30 rounded-lg py-2">
                                            <p className="text-sm font-bold text-amber-600 dark:text-amber-400">{todayXP}</p>
                                            <p className="text-[8px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">xp</p>
                                        </div>
                                        <div className="text-center bg-white/50 dark:bg-slate-800/30 rounded-lg py-2">
                                            <p className="text-sm font-bold text-violet-600 dark:text-violet-400">{todayTime}dk</p>
                                            <p className="text-[8px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider">süre</p>
                                        </div>
                                    </div>

                                    {/* Günün motivasyon mesajı */}
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center italic leading-relaxed">{tip}</p>
                                </div>
                            )
                        })()}
                    </div>
                </div>

                {/* Son Aktiviteler */}
                <div className="bg-white dark:bg-slate-800/80 p-5 rounded-2xl border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Son Aktiviteler</h3>
                        <Link href={`${wsPrefix}/tasks`} className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                            Tümünü Gör →
                        </Link>
                    </div>
                    {activities.length > 0 ? (
                        <div className="space-y-2">
                            {activities.map((act, i) => {
                                const style = activityCategoryStyle[act.category ?? act.entity_type ?? 'other']
                                    ?? activityCategoryStyle.other
                                const emoji  = act.emoji  ?? '📌'
                                const label  = act.label  ?? act.action ?? '—'
                                const actUser = act.user_name ?? null
                                const ts     = act.created_at ?? (act as any).timestamp
                                return (
                                    <div key={act.id ?? i} className="flex items-start gap-3 py-1.5">
                                        {/* Emoji badge */}
                                        <div className={`w-7 h-7 rounded-lg border ${style.bg} ${style.border} flex items-center justify-center shrink-0 mt-0.5 text-[13px]`}>
                                            {emoji}
                                        </div>
                                        {/* İçerik */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-baseline gap-1.5 flex-wrap">
                                                {actUser && (
                                                    <span className="text-[12px] font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                                                        {actUser}
                                                    </span>
                                                )}
                                                <span className="text-[12px] text-slate-600 dark:text-slate-300 leading-snug">
                                                    {label}
                                                </span>
                                            </div>
                                            {(act.metadata as Record<string, string>)?.title && (
                                                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                                                    "{(act.metadata as Record<string, string>).title}"
                                                </p>
                                            )}
                                        </div>
                                        {/* Zaman */}
                                        {ts && (
                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 mt-1 whitespace-nowrap">
                                                {formatActivityTime(ts)}
                                            </span>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-6">
                            <Zap size={20} className="text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                            <p className="text-xs text-slate-400 dark:text-slate-500">Henüz aktivite yok — görev oluşturarak başla</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Workspace Popup — Framer Motion */}
            <AnimatePresence>
                {selectedTeam && (
                    <motion.div
                        className="fixed inset-0 z-50 flex items-center justify-center"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={() => setSelectedTeam(null)}
                    >
                        {/* Backdrop */}
                        <motion.div
                            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        />

                        {/* Modal */}
                        <motion.div
                            className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg mx-4 overflow-hidden"
                            layoutId={`ws-card-${selectedTeam.id}`}
                            initial={{ scale: 0.6, opacity: 0, y: 40 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.8, opacity: 0, y: 20 }}
                            transition={{ type: 'spring', damping: 28, stiffness: 350 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Header — büyük workspace simgesi */}
                            <div className="relative overflow-hidden">
                                <div
                                    className="h-24 w-full"
                                    style={{ background: `linear-gradient(135deg, ${wsColorHex(selectedTeam.name)}33, ${wsColorHex(selectedTeam.name)}11)` }}
                                />
                                <motion.div
                                    layoutId={`ws-icon-${selectedTeam.id}`}
                                    className={`absolute -bottom-6 left-6 w-16 h-16 rounded-xl ${wsColor(selectedTeam.name)} flex items-center justify-center text-white shadow-lg ring-4 ring-white dark:ring-slate-800`}
                                >
                                    <span className="text-2xl font-bold">{selectedTeam.name.substring(0, 2).toUpperCase()}</span>
                                </motion.div>
                                <button
                                    onClick={() => setSelectedTeam(null)}
                                    className="absolute top-3 right-3 p-2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 bg-white/80 dark:bg-slate-900/60 backdrop-blur rounded-lg transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* İsim ve açıklama */}
                            <div className="pt-10 px-6 pb-2">
                                <motion.h2 layoutId={`ws-name-${selectedTeam.id}`} className="text-xl font-bold text-slate-900 dark:text-slate-100">
                                    {selectedTeam.name}
                                </motion.h2>
                                {selectedTeam.description && (
                                    <motion.p
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.15 }}
                                        className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2"
                                    >
                                        {selectedTeam.description}
                                    </motion.p>
                                )}
                            </div>

                            {/* Bilgi kartları */}
                            <motion.div
                                className="p-6 pt-4"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                            >
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                        <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                            <Users size={14} />
                                            <span className="text-xs font-medium">Üye Sayısı</span>
                                        </div>
                                        <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{selectedTeam.member_count}</p>
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                        <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                            <Briefcase size={14} />
                                            <span className="text-xs font-medium">Sektör</span>
                                        </div>
                                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{selectedTeam.industry || 'Belirtilmedi'}</p>
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                        <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                            <Calendar size={14} />
                                            <span className="text-xs font-medium">Oluşturulma</span>
                                        </div>
                                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{timeAgo(selectedTeam.created_at)}</p>
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                        <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                            {(() => {
                                                const role = wsRole(selectedTeam, user?.id)
                                                const ri = ROLE_INFO[role] || ROLE_INFO.member
                                                return <>{ri.icon}<span className="text-xs font-medium">Rolünüz</span></>
                                            })()}
                                        </div>
                                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                            {(ROLE_INFO[wsRole(selectedTeam, user?.id)] || ROLE_INFO.member).label}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>

                            {/* Workspace'e Gir butonu */}
                            <motion.div
                                className="px-6 pb-6"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                            >
                                <Link
                                    href={`/w/${selectedTeam.id}/dashboard`}
                                    onClick={() => setSelectedTeam(null)}
                                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm dark:shadow-violet-900/30"
                                >
                                    Workspace'e Gir <ArrowRight size={16} />
                                </Link>
                            </motion.div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
