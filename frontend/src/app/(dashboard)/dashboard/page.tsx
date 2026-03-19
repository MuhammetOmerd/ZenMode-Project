'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
    CheckSquare, Activity, ShieldAlert, Network, FileText,
    Trophy, Plus, ArrowRight, Loader2, AlertTriangle,
    Zap, Users, Bell, X, Folder, Crown, Clock, BrainCircuit,
    ShieldCheck, User, Calendar, Briefcase, Sparkles, GitBranch, Smile,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { tasksApi, dashboardApi, activityApi, notificationsApi, teamsApi } from '@/lib/api'

const WS_COLORS = [
    'bg-blue-500', 'bg-violet-500', 'bg-emerald-500',
    'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500',
]
const WS_COLORS_HEX = [
    '#3b82f6', '#8b5cf6', '#10b981',
    '#f59e0b', '#f43f5e', '#06b6d4', '#6366f1',
]
function wsColorIdx(name: string) { return (name.charCodeAt(0) || 0) % WS_COLORS.length }
function wsColor(name: string) { return WS_COLORS[wsColorIdx(name)] }
function wsColorHex(name: string) { return WS_COLORS_HEX[wsColorIdx(name)] }

function wsRole(team: any, userId: string | undefined): string {
    if (!userId) return 'member'
    if (team.owner_id === userId) return 'owner'
    const m = team.members?.find((m: any) => m.user_id === userId)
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
    summary: any
    stats: any
    activities: any[]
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
    const [teams, setTeams] = useState<any[]>([])
    const [selectedTeam, setSelectedTeam] = useState<any>(null)

    const fetchAll = async () => {
        setLoading(true)
        setError(null)

        const errors: DashboardData['errors'] = {}

        let summary: any = null
        let stats: any = null
        let activities: any[] = []
        let unreadCount = 0

        try { summary = await dashboardApi.summary() } catch (e: any) { errors.summary = e?.message || 'Özet yüklenemedi' }
        try { stats = await tasksApi.stats() } catch (e: any) { errors.stats = e?.message || 'Görev istatistikleri yüklenemedi' }
        try {
            const raw = await activityApi.list({ limit: 6 })
            activities = Array.isArray(raw) ? raw : []
        } catch (e: any) { errors.activities = e?.message || 'Aktiviteler yüklenemedi' }
        try {
            const unread = await notificationsApi.unreadCount()
            unreadCount = unread?.count ?? 0
        } catch (e: any) { errors.unreadCount = e?.message || 'Bildirimler yüklenemedi' }
        try {
            const t = await teamsApi.list()
            setTeams(t || [])
        } catch { }

        setData({ summary, stats, activities, unreadCount, errors })

        if (!summary && !stats && activities.length === 0 && unreadCount === 0 && Object.keys(errors).length === 4) {
            setError('Tüm veriler yüklenirken hata oluştu')
        }

        setLoading(false)
    }

    useEffect(() => { fetchAll() }, [])

    const today = new Date().toLocaleDateString('tr-TR', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    })

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="animate-spin text-slate-500" size={32} />
            </div>
        )
    }

    if (error) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle size={32} className="text-red-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-500">{error}</p>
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

    const modules = [
        { href: `${wsPrefix}/tasks`, icon: CheckSquare, label: 'Görevler', iconColor: 'text-blue-600', iconBg: 'bg-blue-50' },
        { href: `${wsPrefix}/daily-log`, icon: FileText, label: 'Daily Log', iconColor: 'text-violet-600', iconBg: 'bg-violet-50' },
        { href: `${wsPrefix}/workflow`, icon: Network, label: 'İş Akışı', iconColor: 'text-cyan-600', iconBg: 'bg-cyan-50' },
        { href: `${wsPrefix}/health-matrix`, icon: Activity, label: 'Sağlık', iconColor: 'text-emerald-600', iconBg: 'bg-emerald-50' },
        { href: `${wsPrefix}/risks`, icon: ShieldAlert, label: 'Risk', iconColor: 'text-rose-600', iconBg: 'bg-rose-50' },
        { href: `${wsPrefix}/rewards`, icon: Trophy, label: 'Ödüller', iconColor: 'text-amber-600', iconBg: 'bg-amber-50' },
        { href: `${wsPrefix}/skill-tree`, icon: Sparkles, label: 'Yetenekler', iconColor: 'text-pink-600', iconBg: 'bg-pink-50' },
        { href: `${wsPrefix}/time-tracking`, icon: Clock, label: 'Zaman', iconColor: 'text-indigo-600', iconBg: 'bg-indigo-50' },
        { href: `${wsPrefix}/sprints`, icon: GitBranch, label: 'Sprint', iconColor: 'text-purple-600', iconBg: 'bg-purple-50' },
        { href: `${wsPrefix}/mood`, icon: Smile, label: 'Mood', iconColor: 'text-teal-600', iconBg: 'bg-teal-50' },
    ]

    const activityIconMap: Record<string, any> = {
        task: CheckSquare,
        workflow: Network,
        user: Users,
        notification: Bell,
    }

    return (
        <div className="flex gap-5 h-full">
            {/* Sol: Ana içerik */}
            <div className="flex-1 min-w-0 space-y-6 overflow-y-auto pb-4">
                {/* Header */}
                <div className="flex items-start justify-between flex-wrap gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">
                            Merhaba, {user?.full_name?.split(' ')[0] ?? 'Kullanıcı'} 👋
                        </h1>
                        <p className="text-slate-500 text-sm mt-0.5 capitalize">{today}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-600 text-xs font-medium">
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

                {/* Workspace'ler */}
                {teams.length > 0 && (
                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <Folder size={14} className="text-slate-400" />
                            <h2 className="text-sm font-semibold text-slate-900">Workspace'lerim</h2>
                            <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-full">{teams.length}</span>
                        </div>
                        <div className="flex gap-4 overflow-x-auto pb-2">
                            {teams.map((team: any) => {
                                const color = wsColor(team.name)
                                const role = wsRole(team, user?.id)
                                const isOwner = role === 'owner' || role === 'admin'
                                return (
                                    <motion.button
                                        key={team.id}
                                        layoutId={`ws-card-${team.id}`}
                                        onClick={() => setSelectedTeam(team)}
                                        className="flex flex-col items-center gap-2 min-w-[100px] p-4 bg-white border border-slate-200 rounded-2xl hover:shadow-md hover:border-blue-200 transition-shadow group relative"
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
                                            <motion.p layoutId={`ws-name-${team.id}`} className="text-xs font-semibold text-slate-800 truncate max-w-[90px]">
                                                {team.name}
                                            </motion.p>
                                            <p className="text-[10px] text-slate-400 mt-0.5">{team.member_count} üye</p>
                                        </div>
                                    </motion.button>
                                )
                            })}
                        </div>
                    </div>
                )}

                {/* Workspace Özet Paneli */}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-5 pt-5 pb-4 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 bg-blue-50 rounded-xl border border-blue-200">
                                <Folder size={15} className="text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-semibold text-slate-900 truncate">
                                    {activeWorkspace?.name ?? 'Çalışma Alanı'}
                                </h3>
                                <p className="text-[10px] text-slate-500">Workspace özeti</p>
                            </div>
                            {activeWorkspace?.role === 'owner' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 border border-amber-200 rounded-full text-[10px] font-bold text-amber-600">
                                    <Crown size={9} /> Sahip
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-4 gap-3 p-4">
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Görev</p>
                            <p className="text-xl font-bold text-slate-900">{stats?.total ?? '—'}</p>
                            <div className="flex gap-1 mt-1">
                                <span className="text-[9px] px-1 py-0.5 bg-amber-50 text-amber-600 rounded font-semibold">{stats?.['in-progress'] ?? 0}</span>
                                <span className="text-[9px] px-1 py-0.5 bg-emerald-50 text-emerald-600 rounded font-semibold">{stats?.done ?? 0}</span>
                            </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Sağlık</p>
                            <p className="text-xl font-bold text-emerald-600">{summary?.health?.score ?? '—'}</p>
                            <p className="text-[9px] text-slate-500 mt-1">{summary?.health?.trend ? `+${summary.health.trend}` : 'Stabil'}</p>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Üye</p>
                            <p className="text-xl font-bold text-slate-900">{activeWorkspace?.member_count ?? '—'}</p>
                            <p className="text-[9px] text-slate-500 mt-1">aktif</p>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Darboğaz</p>
                            <p className="text-xl font-bold text-rose-500">{summary?.bottlenecks?.count ?? 0}</p>
                            <p className="text-[9px] text-slate-500 mt-1">{summary?.risk?.confidence ? `%${summary.risk.confidence}` : '—'}</p>
                        </div>
                    </div>
                </div>

                {/* Son Aktiviteler */}
                <div className="bg-secondary/50 p-5 rounded-2xl border border-border">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-slate-900">Son Aktiviteler</h3>
                        <Link href={`${wsPrefix}/tasks`} className="text-[11px] text-slate-500 hover:text-slate-600 transition-colors">
                            Tümünü Gör →
                        </Link>
                    </div>
                    {activities.length > 0 ? (
                        <div className="space-y-3">
                            {activities.map((act: any, i: number) => {
                                const Icon = activityIconMap[act.type] ?? Zap
                                return (
                                    <div key={act.id ?? i} className="flex items-start gap-3">
                                        <div className="p-1.5 bg-slate-50 border border-slate-200 rounded-lg mt-0.5 shrink-0">
                                            <Icon size={11} className="text-slate-500" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[13px] text-slate-600 leading-snug">{act.action}</p>
                                            {act.entity_name && (
                                                <p className="text-[11px] text-slate-500 mt-0.5 truncate">{act.entity_name}</p>
                                            )}
                                        </div>
                                        {act.timestamp && (
                                            <span className="text-[10px] text-slate-500 shrink-0 mt-0.5">
                                                {new Date(act.timestamp).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-8">
                            <Zap size={22} className="text-slate-600 mx-auto mb-2" />
                            <p className="text-sm text-slate-500">Henüz aktivite yok</p>
                            <p className="text-xs text-slate-500 mt-1">Görev oluşturarak başla</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Sağ: Modül kısayolları (dar dikey sütun) */}
            <div className="hidden lg:flex flex-col w-[72px] shrink-0 gap-2 pt-1">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider text-center mb-1">Modüller</p>
                {modules.map((mod) => (
                    <Link
                        key={mod.href}
                        href={mod.href}
                        className="group flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border border-transparent hover:border-slate-200 hover:bg-white hover:shadow-sm transition-all"
                    >
                        <div className={`p-2 ${mod.iconBg} rounded-lg border border-slate-100 group-hover:scale-110 transition-transform`}>
                            <mod.icon size={14} className={mod.iconColor} />
                        </div>
                        <span className="text-[9px] font-medium text-slate-500 group-hover:text-slate-800 transition-colors text-center leading-tight">
                            {mod.label}
                        </span>
                    </Link>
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
                            className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg mx-4 overflow-hidden"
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
                                    className={`absolute -bottom-6 left-6 w-16 h-16 rounded-xl ${wsColor(selectedTeam.name)} flex items-center justify-center text-white shadow-lg ring-4 ring-white`}
                                >
                                    <span className="text-2xl font-bold">{selectedTeam.name.substring(0, 2).toUpperCase()}</span>
                                </motion.div>
                                <button
                                    onClick={() => setSelectedTeam(null)}
                                    className="absolute top-3 right-3 p-2 text-slate-400 hover:text-slate-600 bg-white/80 backdrop-blur rounded-lg transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* İsim ve açıklama */}
                            <div className="pt-10 px-6 pb-2">
                                <motion.h2 layoutId={`ws-name-${selectedTeam.id}`} className="text-xl font-bold text-slate-900">
                                    {selectedTeam.name}
                                </motion.h2>
                                {selectedTeam.description && (
                                    <motion.p
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.15 }}
                                        className="text-sm text-slate-500 mt-1 line-clamp-2"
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
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="flex items-center gap-2 text-slate-400 mb-1">
                                            <Users size={14} />
                                            <span className="text-xs font-medium">Üye Sayısı</span>
                                        </div>
                                        <p className="text-lg font-bold text-slate-900">{selectedTeam.member_count}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="flex items-center gap-2 text-slate-400 mb-1">
                                            <Briefcase size={14} />
                                            <span className="text-xs font-medium">Sektör</span>
                                        </div>
                                        <p className="text-sm font-bold text-slate-900 truncate">{selectedTeam.industry || 'Belirtilmedi'}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="flex items-center gap-2 text-slate-400 mb-1">
                                            <Calendar size={14} />
                                            <span className="text-xs font-medium">Oluşturulma</span>
                                        </div>
                                        <p className="text-sm font-bold text-slate-900">{timeAgo(selectedTeam.created_at)}</p>
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="flex items-center gap-2 text-slate-400 mb-1">
                                            {(() => {
                                                const role = wsRole(selectedTeam, user?.id)
                                                const ri = ROLE_INFO[role] || ROLE_INFO.member
                                                return <>{ri.icon}<span className="text-xs font-medium">Rolünüz</span></>
                                            })()}
                                        </div>
                                        <p className="text-sm font-bold text-slate-900">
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
