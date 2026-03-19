'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
    CheckSquare, Activity, ShieldAlert, Network, FileText,
    Trophy, BrainCircuit, Plus, ArrowRight, Loader2, AlertTriangle,
    Zap, Users, Bell, ListTodo, X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { tasksApi, dashboardApi, activityApi, notificationsApi } from '@/lib/api'

interface DashboardData {
    summary: any
    stats: any
    activities: any[]
    unreadCount: number
    errors: { summary?: string; stats?: string; activities?: string; unreadCount?: string }
}

export default function DashboardPage() {
    const { user } = useAuthStore()
    const { activeWorkspace } = useWorkspaceStore()
    const wsPrefix = activeWorkspace ? `/w/${activeWorkspace.id}` : ''
    const [data, setData] = useState<DashboardData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [workflowModalOpen, setWorkflowModalOpen] = useState(false)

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

        setData({ summary, stats, activities, unreadCount, errors })

        // Only show a global error if ALL calls failed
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
                    <button
                        onClick={fetchAll}
                        className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition-colors"
                    >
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

    const topCards = [
        {
            label: 'Toplam Görev',
            value: stats?.total ?? '—',
            sub: null,
            subItems: [
                { label: 'Devam Eden', value: stats?.['in-progress'] ?? stats?.inprogress ?? 0, color: 'text-amber-600', bg: 'bg-amber-50' },
                { label: 'Tamamlanan', value: stats?.done ?? 0, color: 'text-teal-600', bg: 'bg-teal-50' },
            ],
            icon: ListTodo,
            bg: 'bg-blue-50',
            border: 'border-blue-200',
            text: 'text-blue-600',
            href: `${wsPrefix}/tasks`,
        },
        {
            label: 'İş Akışı',
            value: summary?.bottlenecks?.count ?? '—',
            sub: 'darboğaz tespit edildi',
            subItems: null,
            icon: Network,
            bg: 'bg-cyan-50',
            border: 'border-cyan-200',
            text: 'text-cyan-600',
            href: null,
            isWorkflowPreview: true,
        },
        {
            label: 'Sağlık Skoru',
            value: summary?.health?.score ?? '—',
            sub: summary?.health?.trend ? `+${summary.health.trend} bu hafta` : 'Stabil',
            subItems: null,
            icon: Activity,
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            text: 'text-emerald-600',
            href: `${wsPrefix}/health-matrix`,
        },
        {
            label: 'Risk / Darboğaz',
            value: summary?.risk?.confidence ?? '—',
            sub: `${summary?.bottlenecks?.count ?? 0} darboğaz`,
            subItems: null,
            icon: ShieldAlert,
            bg: 'bg-rose-50',
            border: 'border-rose-200',
            text: 'text-rose-600',
            href: `${wsPrefix}/risks`,
        },
    ]

    const modules = [
        {
            href: `${wsPrefix}/tasks`,
            icon: CheckSquare,
            label: 'Görev Panosu',
            desc: 'Kanban görünümü, AI önerileri ve batch operasyonları',
            gradient: 'from-blue-500/10 to-indigo-500/10',
            border: 'border-blue-200 hover:border-blue-500/50',
            iconBg: 'bg-blue-50 border-blue-200',
            iconColor: 'text-blue-600',
        },
        {
            href: `${wsPrefix}/daily-log`,
            icon: FileText,
            label: 'Daily Log',
            desc: 'Günlük rapor, performans takibi ve AI destekli analiz',
            gradient: 'from-violet-500/10 to-purple-500/10',
            border: 'border-violet-200 hover:border-violet-500/50',
            iconBg: 'bg-violet-50 border-violet-200',
            iconColor: 'text-violet-600',
        },
        {
            href: `${wsPrefix}/workflow`,
            icon: Network,
            label: 'İş Akışı & Bağımlılık',
            desc: 'Bağımlılık haritası, Gantt ve darboğaz analizi',
            gradient: 'from-cyan-500/10 to-blue-500/10',
            border: 'border-cyan-200 hover:border-cyan-500/50',
            iconBg: 'bg-cyan-50 border-cyan-200',
            iconColor: 'text-cyan-600',
        },
        {
            href: `${wsPrefix}/health-matrix`,
            icon: Activity,
            label: 'Sağlık Matrisi',
            desc: 'Departman sağlığı, ROI ve proje nabzı takibi',
            gradient: 'from-emerald-500/10 to-green-500/10',
            border: 'border-emerald-200 hover:border-emerald-500/50',
            iconBg: 'bg-emerald-50 border-emerald-200',
            iconColor: 'text-emerald-600',
        },
        {
            href: `${wsPrefix}/risks`,
            icon: ShieldAlert,
            label: 'Risk Simülasyonu',
            desc: 'Risk analizi, senaryo karşılaştırması ve heatmap',
            gradient: 'from-amber-500/10 to-orange-500/10',
            border: 'border-amber-200 hover:border-amber-500/50',
            iconBg: 'bg-amber-50 border-amber-200',
            iconColor: 'text-amber-600',
        },
        {
            href: `${wsPrefix}/rewards`,
            icon: Trophy,
            label: 'Ödüller & Rozetler',
            desc: 'Puanlar, rozetler ve takım liderlik tablosu',
            gradient: 'from-yellow-500/10 to-amber-500/10',
            border: 'border-yellow-200 hover:border-yellow-500/50',
            iconBg: 'bg-yellow-50 border-yellow-200',
            iconColor: 'text-yellow-600',
        },
    ]

    const activityIconMap: Record<string, any> = {
        task: CheckSquare,
        workflow: Network,
        user: Users,
        notification: Bell,
    }

    return (
        <div className="space-y-6">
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

            {/* Top Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {topCards.map((card: any) => {
                    const inner = (
                        <>
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                    {card.label}
                                </span>
                                <div className={`p-1.5 ${card.bg} rounded-lg border ${card.border}`}>
                                    <card.icon size={14} className={card.text} />
                                </div>
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-slate-900">{card.value}</p>
                                {card.subItems ? (
                                    <div className="flex gap-2 mt-1.5">
                                        {card.subItems.map((item: any) => (
                                            <div key={item.label} className={`flex items-center gap-1 px-2 py-0.5 ${item.bg} rounded-md`}>
                                                <span className={`text-[11px] font-bold ${item.color}`}>{item.value}</span>
                                                <span className="text-[10px] text-slate-500">{item.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-500 mt-0.5">{card.sub}</p>
                                )}
                            </div>
                        </>
                    )
                    if (card.isWorkflowPreview) {
                        return (
                            <button
                                key={card.label}
                                onClick={() => setWorkflowModalOpen(true)}
                                className={`bg-secondary/50 p-5 rounded-2xl border ${card.border} flex flex-col gap-3 hover:shadow-md hover:-translate-y-0.5 transition-all text-left w-full`}
                            >
                                {inner}
                            </button>
                        )
                    }
                    return (
                        <Link
                            key={card.label}
                            href={card.href}
                            className={`bg-secondary/50 p-5 rounded-2xl border ${card.border} flex flex-col gap-3 hover:shadow-md hover:-translate-y-0.5 transition-all`}
                        >
                            {inner}
                        </Link>
                    )
                })}
            </div>

            {/* Modules Grid */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-slate-900">Modüller</h2>
                    <span className="text-xs text-slate-500">{modules.length} modül</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {modules.map((mod) => (
                        <Link key={mod.href} href={mod.href} className="group">
                            <div
                                className={`bg-gradient-to-br ${mod.gradient} p-5 rounded-2xl border ${mod.border} transition-all hover:shadow-lg hover:shadow-black/20`}
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div className={`p-2.5 ${mod.iconBg} rounded-xl border`}>
                                        <mod.icon size={17} className={mod.iconColor} />
                                    </div>
                                    <ArrowRight
                                        size={14}
                                        className="text-slate-500 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
                                    />
                                </div>
                                <h3 className="font-semibold text-sm text-slate-900 mb-1">{mod.label}</h3>
                                <p className="text-xs text-slate-500 leading-relaxed">{mod.desc}</p>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>

            {/* Bottom Row: Activity + AI */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                {/* Activity Feed */}
                <div className="lg:col-span-3 bg-secondary/50 p-5 rounded-2xl border border-border">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-slate-900">Son Aktiviteler</h3>
                        <Link
                            href={`${wsPrefix}/tasks`}
                            className="text-[11px] text-slate-500 hover:text-slate-600 transition-colors"
                        >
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
                                                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                                    {act.entity_name}
                                                </p>
                                            )}
                                        </div>
                                        {act.timestamp && (
                                            <span className="text-[10px] text-slate-500 shrink-0 mt-0.5">
                                                {new Date(act.timestamp).toLocaleTimeString('tr-TR', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}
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

                {/* AI Assistant */}
                <div className="lg:col-span-2 bg-gradient-to-br from-blue-500/10 via-violet-500/10 to-purple-500/10 p-5 rounded-2xl border border-violet-200 flex flex-col">
                    <div className="flex items-center gap-2.5 mb-4">
                        <div className="p-2 bg-violet-50 rounded-xl border border-violet-200">
                            <BrainCircuit size={15} className="text-violet-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-slate-900">AI Asistan</h3>
                            <p className="text-[10px] text-slate-500">ZenTeam Intelligence</p>
                        </div>
                        <div className="ml-auto flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-[10px] text-slate-500">Aktif</span>
                        </div>
                    </div>

                    <div className="flex-1 space-y-2.5">
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                            <p className="text-[12px] text-slate-600 leading-relaxed">
                                Proje sağlık skorunu artırmak için{' '}
                                <strong className="text-violet-300">Workflow</strong> modülündeki
                                darboğazları çöz.
                            </p>
                        </div>
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                            <p className="text-[12px] text-slate-600 leading-relaxed">
                                Günlük raporunu girerek{' '}
                                <strong className="text-amber-300">puan kazan</strong> ve liderlik
                                tablosuna çık.
                            </p>
                        </div>
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                            <p className="text-[12px] text-slate-600 leading-relaxed">
                                Risk analizini güncellemek için{' '}
                                <strong className="text-rose-300">simülasyon</strong> çalıştır.
                            </p>
                        </div>
                    </div>


                </div>
            </div>

            {/* Workflow Preview Modal */}
            {workflowModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
                    onClick={() => setWorkflowModalOpen(false)}
                >
                    <div
                        className="bg-white rounded-2xl border border-border shadow-2xl w-full max-w-lg mx-4 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-5 border-b border-border">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-cyan-50 rounded-xl border border-cyan-200">
                                    <Network size={16} className="text-cyan-600" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-semibold text-slate-900">İş Akışı & Bağımlılık</h2>
                                    <p className="text-[11px] text-slate-500">Gerçek zamanlı darboğaz analizi</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setWorkflowModalOpen(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Stats Grid */}
                        <div className="grid grid-cols-3 gap-3 p-5">
                            <div className="p-3 bg-slate-50 border border-border rounded-xl text-center">
                                <p className="text-2xl font-bold text-red-600">{summary?.bottlenecks?.count ?? 0}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">Darboğaz</p>
                            </div>
                            <div className="p-3 bg-slate-50 border border-border rounded-xl text-center">
                                <p className="text-2xl font-bold text-emerald-600">{summary?.health?.score ?? '—'}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">Sağlık Skoru</p>
                            </div>
                            <div className="p-3 bg-slate-50 border border-border rounded-xl text-center">
                                <p className="text-2xl font-bold text-slate-900">{summary?.risk?.confidence ?? '—'}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">Risk Güveni</p>
                            </div>
                        </div>

                        {/* AI Insight */}
                        <div className="px-5 pb-3">
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                                <div className="flex items-center gap-2 text-blue-600 mb-2">
                                    <BrainCircuit size={13} />
                                    <span className="text-[10px] font-bold uppercase tracking-wider">YZ İçgörüsü</span>
                                </div>
                                <p className="text-[12px] text-blue-700 leading-relaxed">
                                    {summary?.bottlenecks?.count > 0
                                        ? `${summary.bottlenecks.count} kritik darboğaz tespit edildi. İş akışını optimize etmek için workflow sayfasını incele.`
                                        : 'Aktif darboğaz yok. İş akışı sağlıklı görünüyor.'}
                                </p>
                            </div>
                        </div>

                        {/* Quick Stats Row */}
                        <div className="px-5 pb-3">
                            <div className="flex items-center justify-between text-[12px] text-slate-500 py-3 border-t border-border">
                                <span>Global sağlık trendi</span>
                                <span className="font-semibold text-emerald-600">
                                    {summary?.health?.trend ? `+${summary.health.trend} bu hafta` : 'Stabil'}
                                </span>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-5 pb-5">
                            <Link
                                href={`${wsPrefix}/workflow`}
                                onClick={() => setWorkflowModalOpen(false)}
                                className="flex items-center justify-center gap-2 w-full py-2.5 bg-cyan-600 text-white rounded-xl text-sm font-medium hover:bg-cyan-500 transition-colors"
                            >
                                Tam Görünüme Geç <ArrowRight size={14} />
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
