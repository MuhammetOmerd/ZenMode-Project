'use client'

import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
    CheckSquare, Activity, ShieldAlert, Network, FileText,
    Trophy, Plus, ArrowRight, Loader2, AlertTriangle,
    Zap, Users, Bell, X, Folder, Crown, Clock,
    ShieldCheck, User, Calendar, Briefcase, BarChart2,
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

// ── Memoized module card ──────────────────────────────────────────
// React.memo skips re-render when mod, idx, onPointerDown and isDragging
// haven't changed — saves work when parent state updates (data, teams, etc.)
type ModuleItem = { key: string; href: string; icon: React.ComponentType<{ size?: number; className?: string }>; label: string; desc: string; iconColor: string; iconBg: string }
const ModuleCard = memo(function ModuleCard({ mod, idx, onPointerDown, isDragging }: {
    mod: ModuleItem
    idx: number
    onPointerDown: (e: React.PointerEvent, idx: number) => void
    isDragging: React.MutableRefObject<boolean>
}) {
    return (
        <div data-module={mod.key} onPointerDown={(e) => onPointerDown(e, idx)} className="cursor-grab active:cursor-grabbing select-none">
            <Link
                href={mod.href}
                draggable={false}
                onClick={(e) => { if (isDragging.current) e.preventDefault() }}
                className="group flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800/80 hover:shadow-sm transition-all"
                title={mod.desc}
            >
                <div className={`p-2 ${mod.iconBg} rounded-lg border border-slate-100 dark:border-slate-700 group-hover:scale-110 transition-transform`}>
                    <mod.icon size={14} className={mod.iconColor} />
                </div>
                <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200 transition-colors text-center leading-tight">
                    {mod.label}
                </span>
            </Link>
        </div>
    )
})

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
    const [moduleOrder, setModuleOrder] = useState<string[]>(() => {
        if (typeof window === 'undefined') return []
        try {
            const saved = localStorage.getItem('zenteam-module-order')
            return saved ? JSON.parse(saved) : []
        } catch { return [] }
    })
    const dragIndex = useRef<number | null>(null)
    const moduleDragging = useRef<boolean>(false)
    const modulesContainerRef = useRef<HTMLDivElement>(null)
    const modulesRef = useRef<ModuleItem[]>([])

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

    useEffect(() => {
        // AbortController cancels in-flight fetch when workspace changes,
        // preventing stale responses from overwriting fresh state.
        const controller = new AbortController()
        let cancelled = false

        const run = async () => {
            setLoading(true)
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
                teamsList = await teamsApi.list()
            } catch { /* ignore */ }

            if (cancelled) return  // workspace changed before this resolved

            setTeams(teamsList)
            setData({ summary, stats, activities, unreadCount, errors })

            if (!summary && !stats && activities.length === 0 && unreadCount === 0 && Object.keys(errors).length === 4) {
                setError('Tüm veriler yüklenirken hata oluştu')
            }
            setLoading(false)

            const myDayTeamId = activeWorkspace?.id || teamsList[0]?.id
            if (myDayTeamId && !cancelled) fetchMyDay(myDayTeamId)
        }

        run()
        return () => { cancelled = true; controller.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeWorkspace?.id])

    // useMemo prevents rebuilding these arrays on every parent state update
    // (data, loading, teams etc.) — only re-computes when wsPrefix or moduleOrder changes
    // IMPORTANT: must be before any early returns to satisfy Rules of Hooks
    const allModules = useMemo(() => [
        { key: 'tasks', href: `${wsPrefix}/tasks`, icon: CheckSquare, label: 'Görevler', desc: 'Görev yönetimi', iconColor: 'text-blue-600 dark:text-blue-400', iconBg: 'bg-blue-50 dark:bg-blue-900/30' },
        { key: 'daily-log', href: `${wsPrefix}/daily-log`, icon: FileText, label: 'Daily Log', desc: 'Günlük kayıtlar', iconColor: 'text-violet-600 dark:text-violet-400', iconBg: 'bg-violet-50 dark:bg-violet-900/30' },
        { key: 'workflow', href: `${wsPrefix}/workflow`, icon: Network, label: 'İş Akışı', desc: 'Bağımlılık analizi', iconColor: 'text-cyan-600 dark:text-cyan-400', iconBg: 'bg-cyan-50 dark:bg-cyan-900/30' },
        { key: 'health-matrix', href: `${wsPrefix}/health-matrix`, icon: Activity, label: 'Sağlık', desc: 'Sağlık matrisi', iconColor: 'text-emerald-600 dark:text-emerald-400', iconBg: 'bg-emerald-50 dark:bg-emerald-900/30' },
        { key: 'risks', href: `${wsPrefix}/risks`, icon: ShieldAlert, label: 'Risk', desc: 'Risk değerlendirme', iconColor: 'text-rose-600 dark:text-rose-400', iconBg: 'bg-rose-50 dark:bg-rose-900/30' },
        { key: 'rewards', href: `${wsPrefix}/rewards`, icon: Trophy, label: 'Ödüller', desc: 'Rozetler & puanlar', iconColor: 'text-amber-600 dark:text-amber-400', iconBg: 'bg-amber-50 dark:bg-amber-900/30' },
        { key: 'calendar', href: `${wsPrefix}/calendar`, icon: Calendar, label: 'Takvim', desc: 'Görev takvimi', iconColor: 'text-indigo-600 dark:text-indigo-400', iconBg: 'bg-indigo-50 dark:bg-indigo-900/30' },
        { key: 'reports', href: `${wsPrefix}/reports`, icon: BarChart2, label: 'Raporlar', desc: 'Performans raporları', iconColor: 'text-teal-600 dark:text-teal-400', iconBg: 'bg-teal-50 dark:bg-teal-900/30' },
    ], [wsPrefix])

    const modules = useMemo(() => moduleOrder.length
        ? [...allModules].sort((a, b) => {
            const ai = moduleOrder.indexOf(a.key)
            const bi = moduleOrder.indexOf(b.key)
            if (ai === -1) return 1
            if (bi === -1) return -1
            return ai - bi
          })
        : allModules,
    [allModules, moduleOrder])

    // Keep ref in sync so pointer-event closure always sees latest order
    modulesRef.current = modules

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
                    <button onClick={fetchAll} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition-colors">
                        Tekrar Dene
                    </button>
                </div>
            </div>
        )
    }

    const summary = data?.summary
    const stats = data?.stats
    const activities = data?.activities ?? []
    const unreadCount = data?.unreadCount ?? 0

    const handleModuleDragStart = (idx: number) => { dragIndex.current = idx }
    const handleModuleDragOver = (e: React.DragEvent, idx: number) => {
        e.preventDefault()
        if (dragIndex.current === null || dragIndex.current === idx) return
        const reordered = [...modules]
        const [moved] = reordered.splice(dragIndex.current, 1)
        reordered.splice(idx, 0, moved)
        dragIndex.current = idx
        const newOrder = reordered.map(m => m.key)
        setModuleOrder(newOrder)
        localStorage.setItem('zenteam-module-order', JSON.stringify(newOrder))
    }
    const handleModuleDragEnd = () => { dragIndex.current = null }

    // useCallback with [] is safe here: the function only reads refs and the
    // stable setModuleOrder setter — no state values captured in the closure.
    const handleModulePointerDown = useCallback((e: React.PointerEvent, idx: number) => {
        if (e.button !== 0) return
        e.preventDefault()
        moduleDragging.current = false
        dragIndex.current = idx

        const onMove = (ev: PointerEvent) => {
            moduleDragging.current = true
            const container = modulesContainerRef.current
            if (!container) return
            // Only select the module wrapper divs (skip <p> label elements)
            const moduleEls = container.querySelectorAll<HTMLElement>('[data-module]')
            for (let i = 0; i < moduleEls.length; i++) {
                const r = moduleEls[i].getBoundingClientRect()
                if (ev.clientY >= r.top && ev.clientY <= r.bottom) {
                    if (dragIndex.current !== null && dragIndex.current !== i) {
                        // Use ref so we always operate on the latest order
                        const reordered = [...modulesRef.current]
                        const [moved] = reordered.splice(dragIndex.current, 1)
                        reordered.splice(i, 0, moved)
                        dragIndex.current = i
                        const newOrder = reordered.map(m => m.key)
                        setModuleOrder(newOrder)
                        localStorage.setItem('zenteam-module-order', JSON.stringify(newOrder))
                    }
                    break
                }
            }
        }
        const onUp = () => {
            document.removeEventListener('pointermove', onMove)
            document.removeEventListener('pointerup', onUp)
            dragIndex.current = null
            setTimeout(() => { moduleDragging.current = false }, 0)
        }
        document.addEventListener('pointermove', onMove)
        document.addEventListener('pointerup', onUp)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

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
        <div className="flex gap-5 h-full">
            {/* Sol: Ana içerik */}
            <div className="flex-1 min-w-0 space-y-6 overflow-y-auto pb-4">
                {/* Header */}
                <div className="flex items-start justify-between flex-wrap gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                            Merhaba, {user?.full_name?.split(' ')[0] ?? 'Kullanıcı'} 👋
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5 capitalize">{today}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-blue-600 dark:text-blue-400 text-xs font-medium">
                                <Bell size={12} />
                                {unreadCount} bildirim
                            </div>
                        )}
                        <Link
                            href={`${wsPrefix}/tasks`}
                            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-500 transition-all"
                        >
                            <Plus size={14} />
                            Yeni Görev
                        </Link>
                    </div>
                </div>

                {/* My Day Personal Section */}
                <MyDaySection
                    data={myDay}
                    loading={myDayLoading}
                    onMoodSubmit={handleMoodSubmit}
                    onTaskAdded={fetchMyDay}
                    wsPrefix={wsPrefix}
                    userId={user?.id ?? ''}
                    teamId={activeWorkspace?.id ?? teams[0]?.id ?? ''}
                    teams={teams}
                />

                {/* Workspace'ler */}
                {teams.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <Folder size={14} className="text-slate-400 dark:text-slate-500" />
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Workspace'lerim</h2>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">{teams.length}</span>
                        </div>
                        <div className="flex gap-4 overflow-x-auto pb-2">
                            {teams.map((team) => {
                                const color = wsColor(team.name)
                                const role = wsRole(team, user?.id)
                                const isOwner = role === 'owner' || role === 'admin'
                                return (
                                    <motion.button
                                        key={team.id}
                                        layoutId={`ws-card-${team.id}`}
                                        onClick={() => setSelectedTeam(team)}
                                        className="flex flex-col items-center gap-2 min-w-[100px] p-4 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl hover:shadow-md hover:border-blue-200 dark:hover:border-blue-700 transition-shadow group relative"
                                        whileHover={{ y: -4, scale: 1.02 }}
                                        whileTap={{ scale: 0.97 }}
                                    >
                                        {isOwner && (
                                            <div className="absolute -top-1.5 -right-1.5 z-10">
                                                <div className="w-5 h-5 bg-amber-400 rounded-full flex items-center justify-center shadow-sm">
                                                    <Crown size={10} className="text-white" />
                                                </div>
                                            </div>
                                        )}
                                        <motion.div
                                            layoutId={`ws-icon-${team.id}`}
                                            className={`w-14 h-14 rounded-xl ${color} flex items-center justify-center text-white shadow-sm`}
                                        >
                                            <span className="text-lg font-bold">{team.name.substring(0, 2).toUpperCase()}</span>
                                        </motion.div>
                                        <div className="text-center">
                                            <motion.p layoutId={`ws-name-${team.id}`} className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[90px]">
                                                {team.name}
                                            </motion.p>
                                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{team.member_count} üye</p>
                                        </div>
                                    </motion.button>
                                )
                            })}
                        </div>
                    </div>
                )}

                {/* Workspace Özet Paneli */}
                <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                    <div className="px-5 pt-5 pb-4 border-b border-slate-100 dark:border-slate-700">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-xl border border-blue-200 dark:border-blue-800">
                                <Folder size={15} className="text-blue-600 dark:text-blue-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {activeWorkspace?.name ?? 'Çalışma Alanı'}
                                </h3>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400">Workspace özeti</p>
                            </div>
                            {activeWorkspace?.role === 'owner' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-full text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                    <Crown size={9} /> Sahip
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-4 gap-3 p-4">
                        <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Görev</p>
                            <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{stats?.total ?? '—'}</p>
                            <div className="flex gap-1 mt-1">
                                <span className="text-[9px] px-1 py-0.5 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded font-semibold">{stats?.['in-progress'] ?? 0}</span>
                                <span className="text-[9px] px-1 py-0.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded font-semibold">{stats?.done ?? 0}</span>
                            </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Sağlık</p>
                            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{summary?.health?.score ?? '—'}</p>
                            <p className="text-[9px] text-slate-500 dark:text-slate-400 mt-1">{summary?.health?.trend ? `+${summary.health.trend}` : 'Stabil'}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Üye</p>
                            <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{activeWorkspace?.member_count ?? '—'}</p>
                            <p className="text-[9px] text-slate-500 dark:text-slate-400 mt-1">aktif</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">Darboğaz</p>
                            <p className="text-xl font-bold text-rose-500 dark:text-rose-400">{summary?.bottlenecks?.count ?? 0}</p>
                            <p className="text-[9px] text-slate-500 dark:text-slate-400 mt-1">{summary?.risk?.confidence ? `%${summary.risk.confidence}` : '—'}</p>
                        </div>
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
                                const user   = act.user_name ?? null
                                const ts     = act.created_at ?? act.timestamp
                                return (
                                    <div key={act.id ?? i} className="flex items-start gap-3 py-1.5">
                                        {/* Emoji badge */}
                                        <div className={`w-7 h-7 rounded-lg border ${style.bg} ${style.border} flex items-center justify-center shrink-0 mt-0.5 text-[13px]`}>
                                            {emoji}
                                        </div>
                                        {/* İçerik */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-baseline gap-1.5 flex-wrap">
                                                {user && (
                                                    <span className="text-[12px] font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                                                        {user}
                                                    </span>
                                                )}
                                                <span className="text-[12px] text-slate-600 dark:text-slate-300 leading-snug">
                                                    {label}
                                                </span>
                                            </div>
                                            {act.metadata?.title && (
                                                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                                                    "{act.metadata.title}"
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
                        <div className="text-center py-8">
                            <Zap size={22} className="text-slate-400 dark:text-slate-500 mx-auto mb-2" />
                            <p className="text-sm text-slate-500 dark:text-slate-400">Henüz aktivite yok</p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Görev oluşturarak başla</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Sağ: Modül kısayolları — sürükle & bırak ile sıralama */}
            <div ref={modulesContainerRef} className="hidden lg:flex flex-col w-20 shrink-0 gap-1.5 pt-1">
                <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-center mb-1">Modüller</p>
                <p className="text-[8px] text-slate-300 dark:text-slate-600 text-center leading-tight mb-1">sürükle to reorder</p>
                {modules.map((mod, idx) => (
                    <ModuleCard
                        key={mod.key}
                        mod={mod}
                        idx={idx}
                        onPointerDown={handleModulePointerDown}
                        isDragging={moduleDragging}
                    />
                ))}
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
                                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors shadow-sm"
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
