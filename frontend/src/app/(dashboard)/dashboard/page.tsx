'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
    CheckSquare, Activity, ShieldAlert, Network, FileText,
    Trophy, BrainCircuit, Plus, ArrowRight, Loader2, AlertTriangle,
    Zap, Clock, Users, Bell, ListTodo, Flame,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { tasksApi, dashboardApi, activityApi, notificationsApi } from '@/lib/api'

interface DashboardData {
    summary: any
    stats: any
    activities: any[]
    unreadCount: number
}

export default function DashboardPage() {
    const { user } = useAuthStore()
    const [data, setData] = useState<DashboardData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const fetchAll = async () => {
        setLoading(true)
        setError(null)
        try {
            const [summary, stats, activities, unread] = await Promise.all([
                dashboardApi.summary(),
                tasksApi.stats(),
                activityApi.list({ limit: 6 }),
                notificationsApi.unreadCount(),
            ])
            setData({
                summary,
                stats,
                activities: Array.isArray(activities) ? activities : [],
                unreadCount: unread?.count ?? 0,
            })
        } catch (err: any) {
            setError(err?.message || 'Veriler yüklenirken hata oluştu')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchAll() }, [])

    const today = new Date().toLocaleDateString('tr-TR', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    })

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="animate-spin text-zinc-400" size={32} />
            </div>
        )
    }

    if (error) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle size={32} className="text-red-400 mx-auto mb-3" />
                    <p className="text-sm text-zinc-400">{error}</p>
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
            sub: `${stats?.done ?? 0} tamamlandı`,
            icon: ListTodo,
            bg: 'bg-blue-500/10',
            border: 'border-blue-500/20',
            text: 'text-blue-400',
        },
        {
            label: 'Devam Eden',
            value: stats?.['in-progress'] ?? stats?.inprogress ?? '—',
            sub: `${stats?.blocked ?? 0} bloke`,
            icon: Clock,
            bg: 'bg-amber-500/10',
            border: 'border-amber-500/20',
            text: 'text-amber-400',
        },
        {
            label: 'Sağlık Skoru',
            value: summary?.health?.score ?? '—',
            sub: summary?.health?.trend ? `+${summary.health.trend} bu hafta` : 'Stabil',
            icon: Activity,
            bg: 'bg-emerald-500/10',
            border: 'border-emerald-500/20',
            text: 'text-emerald-400',
        },
        {
            label: 'Risk / Darboğaz',
            value: summary?.risk?.confidence ?? '—',
            sub: `${summary?.bottlenecks?.count ?? 0} darboğaz`,
            icon: ShieldAlert,
            bg: 'bg-rose-500/10',
            border: 'border-rose-500/20',
            text: 'text-rose-400',
        },
    ]

    const modules = [
        {
            href: '/tasks',
            icon: CheckSquare,
            label: 'Görev Panosu',
            desc: 'Kanban görünümü, AI önerileri ve batch operasyonları',
            gradient: 'from-blue-500/10 to-indigo-500/10',
            border: 'border-blue-500/20 hover:border-blue-500/50',
            iconBg: 'bg-blue-500/10 border-blue-500/20',
            iconColor: 'text-blue-400',
        },
        {
            href: '/daily-evaluation',
            icon: FileText,
            label: 'Gün Sonu Değerlendirme',
            desc: 'Günlük rapor, performans takibi ve AI destekli analiz',
            gradient: 'from-violet-500/10 to-purple-500/10',
            border: 'border-violet-500/20 hover:border-violet-500/50',
            iconBg: 'bg-violet-500/10 border-violet-500/20',
            iconColor: 'text-violet-400',
        },
        {
            href: '/workflow',
            icon: Network,
            label: 'İş Akışı & Bağımlılık',
            desc: 'Bağımlılık haritası, Gantt ve darboğaz analizi',
            gradient: 'from-cyan-500/10 to-blue-500/10',
            border: 'border-cyan-500/20 hover:border-cyan-500/50',
            iconBg: 'bg-cyan-500/10 border-cyan-500/20',
            iconColor: 'text-cyan-400',
        },
        {
            href: '/health-matrix',
            icon: Activity,
            label: 'Sağlık Matrisi',
            desc: 'Departman sağlığı, ROI ve proje nabzı takibi',
            gradient: 'from-emerald-500/10 to-green-500/10',
            border: 'border-emerald-500/20 hover:border-emerald-500/50',
            iconBg: 'bg-emerald-500/10 border-emerald-500/20',
            iconColor: 'text-emerald-400',
        },
        {
            href: '/risks',
            icon: ShieldAlert,
            label: 'Risk Simülasyonu',
            desc: 'Risk analizi, senaryo karşılaştırması ve heatmap',
            gradient: 'from-amber-500/10 to-orange-500/10',
            border: 'border-amber-500/20 hover:border-amber-500/50',
            iconBg: 'bg-amber-500/10 border-amber-500/20',
            iconColor: 'text-amber-400',
        },
        {
            href: '/rewards',
            icon: Trophy,
            label: 'Ödüller & Rozetler',
            desc: 'Puanlar, rozetler ve takım liderlik tablosu',
            gradient: 'from-yellow-500/10 to-amber-500/10',
            border: 'border-yellow-500/20 hover:border-yellow-500/50',
            iconBg: 'bg-yellow-500/10 border-yellow-500/20',
            iconColor: 'text-yellow-400',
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
                    <h1 className="text-2xl font-bold text-white">
                        Merhaba, {user?.full_name?.split(' ')[0] ?? 'Kullanıcı'} 👋
                    </h1>
                    <p className="text-zinc-400 text-sm mt-0.5 capitalize">{today}</p>
                </div>
                <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-400 text-xs font-medium">
                            <Bell size={12} />
                            {unreadCount} bildirim
                        </div>
                    )}
                    <Link
                        href="/tasks"
                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-500 transition-all"
                    >
                        <Plus size={14} />
                        Yeni Görev
                    </Link>
                </div>
            </div>

            {/* Top Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {topCards.map((card) => (
                    <div
                        key={card.label}
                        className={`bg-secondary/50 p-5 rounded-2xl border ${card.border} flex flex-col gap-3`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                                {card.label}
                            </span>
                            <div className={`p-1.5 ${card.bg} rounded-lg border ${card.border}`}>
                                <card.icon size={14} className={card.text} />
                            </div>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">{card.value}</p>
                            <p className="text-xs text-zinc-500 mt-0.5">{card.sub}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Modules Grid */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-white">Modüller</h2>
                    <span className="text-xs text-zinc-600">{modules.length} modül</span>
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
                                        className="text-zinc-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
                                    />
                                </div>
                                <h3 className="font-semibold text-sm text-white mb-1">{mod.label}</h3>
                                <p className="text-xs text-zinc-400 leading-relaxed">{mod.desc}</p>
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
                        <h3 className="text-sm font-semibold text-white">Son Aktiviteler</h3>
                        <Link
                            href="/tasks"
                            className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors"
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
                                        <div className="p-1.5 bg-white/5 border border-white/10 rounded-lg mt-0.5 shrink-0">
                                            <Icon size={11} className="text-zinc-400" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-[13px] text-zinc-300 leading-snug">{act.action}</p>
                                            {act.entity_name && (
                                                <p className="text-[11px] text-zinc-600 mt-0.5 truncate">
                                                    {act.entity_name}
                                                </p>
                                            )}
                                        </div>
                                        {act.timestamp && (
                                            <span className="text-[10px] text-zinc-600 shrink-0 mt-0.5">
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
                            <Zap size={22} className="text-zinc-700 mx-auto mb-2" />
                            <p className="text-sm text-zinc-500">Henüz aktivite yok</p>
                            <p className="text-xs text-zinc-600 mt-1">Görev oluşturarak başla</p>
                        </div>
                    )}
                </div>

                {/* AI Assistant */}
                <div className="lg:col-span-2 bg-gradient-to-br from-blue-500/10 via-violet-500/10 to-purple-500/10 p-5 rounded-2xl border border-violet-500/20 flex flex-col">
                    <div className="flex items-center gap-2.5 mb-4">
                        <div className="p-2 bg-violet-500/10 rounded-xl border border-violet-500/20">
                            <BrainCircuit size={15} className="text-violet-400" />
                        </div>
                        <div>
                            <h3 className="text-sm font-semibold text-white">AI Asistan</h3>
                            <p className="text-[10px] text-zinc-500">ZenTeam Intelligence</p>
                        </div>
                        <div className="ml-auto flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-[10px] text-zinc-500">Aktif</span>
                        </div>
                    </div>

                    <div className="flex-1 space-y-2.5">
                        <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                            <p className="text-[12px] text-zinc-300 leading-relaxed">
                                Proje sağlık skorunu artırmak için{' '}
                                <strong className="text-violet-300">Workflow</strong> modülündeki
                                darboğazları çöz.
                            </p>
                        </div>
                        <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                            <p className="text-[12px] text-zinc-300 leading-relaxed">
                                Günlük raporunu girerek{' '}
                                <strong className="text-amber-300">puan kazan</strong> ve liderlik
                                tablosuna çık.
                            </p>
                        </div>
                        <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                            <p className="text-[12px] text-zinc-300 leading-relaxed">
                                Risk analizini güncellemek için{' '}
                                <strong className="text-rose-300">simülasyon</strong> çalıştır.
                            </p>
                        </div>
                    </div>

                    <Link
                        href="/teamai-hub"
                        className="mt-4 flex items-center justify-center gap-2 p-2.5 bg-violet-500/10 border border-violet-500/20 rounded-xl text-[12px] font-medium text-violet-300 hover:bg-violet-500/20 transition-colors"
                    >
                        <Flame size={12} />
                        TeamAI Hub&apos;ı Aç
                    </Link>
                </div>
            </div>
        </div>
    )
}
