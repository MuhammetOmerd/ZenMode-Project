'use client'

import { useState, useEffect } from 'react'
import {
    Trophy, Zap, Award, Flame, Users, TrendingUp,
    Loader2, Lock, Star, Crown, Target, Sparkles, AlertTriangle,
} from 'lucide-react'
import { rewardsApi, teamsApi, Team } from '@/lib/api'

interface Reward {
    id: string
    badge_type: string
    points: number
    reason: string | null
    awarded_at: string
    user_id: string
    team_id: string
}

interface LeaderboardEntry {
    user_id: string
    full_name: string
    total_points: number
    badge_count?: number
    total_badges?: number
    avatar_url?: string
}

const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }

const BADGE_DEFS = [
    {
        id: 'top_performer',
        emoji: '🌟',
        name: 'Ayın Elemanı',
        desc: 'En yüksek aylık skoru al',
        points: 500,
        gradient: 'from-yellow-500/20 to-amber-500/20',
        border: 'border-yellow-500/30',
        text: 'text-yellow-600',
    },
    {
        id: 'team_player',
        emoji: '🤝',
        name: 'Takım Oyuncusu',
        desc: '10 görevi takım üyesiyle tamamla',
        points: 300,
        gradient: 'from-blue-500/20 to-indigo-500/20',
        border: 'border-blue-500/30',
        text: 'text-blue-600',
    },
    {
        id: 'speed_solver',
        emoji: '⚡',
        name: 'Hızlı Çözücü',
        desc: 'Bir görevi 2 saat içinde tamamla',
        points: 200,
        gradient: 'from-amber-500/20 to-orange-500/20',
        border: 'border-amber-500/30',
        text: 'text-amber-600',
    },
    {
        id: 'consistent',
        emoji: '🎯',
        name: 'Tutarlı Performans',
        desc: '7 gün üst üste rapor gir',
        points: 400,
        gradient: 'from-emerald-500/20 to-green-500/20',
        border: 'border-emerald-500/30',
        text: 'text-emerald-600',
    },
    {
        id: 'innovator',
        emoji: '💡',
        name: 'Yenilikçi',
        desc: '5 yeni öneri sun ve kabul ettir',
        points: 250,
        gradient: 'from-violet-500/20 to-purple-500/20',
        border: 'border-violet-500/30',
        text: 'text-violet-600',
    },
    {
        id: 'mentor',
        emoji: '🏅',
        name: 'Mentor',
        desc: '3 farklı takım üyesine yardım et',
        points: 350,
        gradient: 'from-rose-500/20 to-pink-500/20',
        border: 'border-rose-500/30',
        text: 'text-rose-600',
    },
    {
        id: 'streak_7',
        emoji: '🔥',
        name: '7 Günlük Seri',
        desc: '7 gün üst üste görev tamamla',
        points: 150,
        gradient: 'from-orange-500/20 to-red-500/20',
        border: 'border-orange-500/30',
        text: 'text-orange-600',
    },
    {
        id: 'perfect_week',
        emoji: '💎',
        name: 'Mükemmel Hafta',
        desc: 'Haftalık tüm hedefleri eksiksiz tamamla',
        points: 600,
        gradient: 'from-cyan-500/20 to-blue-500/20',
        border: 'border-cyan-500/30',
        text: 'text-cyan-600',
    },
]

const LEVEL_THRESHOLDS = [
    { name: 'Başlangıç', min: 0, max: 499, color: 'text-slate-500', bar: 'bg-zinc-500' },
    { name: 'Orta', min: 500, max: 999, color: 'text-blue-600', bar: 'bg-blue-500' },
    { name: 'İleri', min: 1000, max: 1999, color: 'text-violet-600', bar: 'bg-violet-500' },
    { name: 'Uzman', min: 2000, max: 4999, color: 'text-amber-600', bar: 'bg-amber-500' },
    { name: 'Efsane', min: 5000, max: Infinity, color: 'text-yellow-600', bar: 'bg-gradient-to-r from-yellow-500 to-amber-500' },
]

function getLevel(points: number) {
    return LEVEL_THRESHOLDS.find((l) => points >= l.min && points <= l.max) ?? LEVEL_THRESHOLDS[0]
}

type TabType = 'badges' | 'leaderboard'

type LbPeriod = 'all' | 'monthly' | 'weekly'

export default function RewardsPage() {
    const [myRewards, setMyRewards] = useState<Reward[]>([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [activeTab, setActiveTab] = useState<TabType>('badges')

    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
    const [lbLoading, setLbLoading] = useState(false)
    const [lbPeriod, setLbPeriod] = useState<LbPeriod>('all')
    const [teamId, setTeamId] = useState<string | null>(null)

    useEffect(() => {
        rewardsApi
            .myRewards()
            .then((r) => setMyRewards(r || []))
            .catch(() => { setMyRewards([]); setLoadError(true) })
            .finally(() => setLoading(false))

        teamsApi.list()
            .then((teams: Team[]) => {
                if (teams?.length > 0) setTeamId(teams[0].id)
            })
            .catch(() => {})
    }, [])

    useEffect(() => {
        if (activeTab !== 'leaderboard' || !teamId) return
        setLbLoading(true)
        rewardsApi
            .leaderboard(teamId, lbPeriod)
            .then((data: LeaderboardEntry[]) => setLeaderboard(data || []))
            .catch(() => setLeaderboard([]))
            .finally(() => setLbLoading(false))
    }, [activeTab, teamId, lbPeriod])

    const totalPoints = myRewards.reduce((s, r) => s + (r.points ?? 0), 0)
    const earnedIds = new Set(myRewards.map((r) => r.badge_type))
    const level = getLevel(totalPoints)
    const nextLevel = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.indexOf(level) + 1]
    const levelProgress = nextLevel
        ? Math.min(100, ((totalPoints - level.min) / (level.max - level.min)) * 100)
        : 100

    // Calculate week points from rewards awarded in the last 7 days
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const weekPoints = myRewards
        .filter((r) => r.awarded_at && new Date(r.awarded_at) >= oneWeekAgo)
        .reduce((s, r) => s + (r.points ?? 0), 0)

    // Calculate streak: consecutive days with at least one reward
    const rewardDates = Array.from(
        new Set(
            myRewards
                .filter((r) => r.awarded_at)
                .map((r) => new Date(r.awarded_at).toISOString().slice(0, 10))
        )
    ).sort((a, b) => b.localeCompare(a)) as string[]

    let streak = 0
    if (rewardDates.length > 0) {
        const today = new Date().toISOString().slice(0, 10)
        let checkDate = today
        for (const d of rewardDates) {
            if (d === checkDate) {
                streak++
                const prev = new Date(checkDate)
                prev.setDate(prev.getDate() - 1)
                checkDate = prev.toISOString().slice(0, 10)
            } else {
                break
            }
        }
    }

    const quickStats = [
        { label: 'Bu Hafta', value: `+${weekPoints} puan`, icon: TrendingUp, color: 'text-emerald-600' },
        { label: 'Rozetler', value: `${earnedIds.size} / ${BADGE_DEFS.length}`, icon: Award, color: 'text-violet-600' },
        { label: 'Aktif Seri', value: `${streak} gün`, icon: Flame, color: 'text-orange-600' },
    ]

    if (loading) {
        return (
            <div className="flex items-center justify-center py-24">
                <Loader2 size={28} className="animate-spin text-blue-400" />
            </div>
        )
    }

    if (loadError) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
                <AlertTriangle size={28} className="text-red-400" />
                <p className="text-sm">Ödül verileri yüklenemedi. Lütfen sayfayı yenileyin.</p>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Ödüller & Rozetler</h1>
                <p className="text-slate-500 text-sm mt-0.5">Başarılarını takip et ve liderlik tablosuna çık</p>
            </div>

            {/* Points Hero Card */}
            <div className="bg-gradient-to-r from-yellow-500/10 via-amber-500/10 to-orange-500/10 p-6 rounded-2xl border border-yellow-200">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-5">
                        <div className="w-16 h-16 rounded-2xl bg-yellow-50 border border-yellow-500/30 flex items-center justify-center shrink-0">
                            <Trophy size={28} className="text-yellow-600" />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                                Toplam Puan
                            </p>
                            <p className="text-4xl font-bold text-slate-900">
                                {totalPoints.toLocaleString('tr-TR')}
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                                <span
                                    className={`text-xs px-2.5 py-0.5 bg-slate-100 border border-slate-200 rounded-full font-semibold ${level.color}`}
                                >
                                    {level.name}
                                </span>
                                <span className="text-xs text-slate-500">
                                    {earnedIds.size} rozet kazanıldı
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Quick stats */}
                    <div className="flex gap-5 shrink-0">
                        {quickStats.map((s) => (
                            <div key={s.label} className="text-center">
                                <s.icon size={15} className={`${s.color} mx-auto mb-1`} />
                                <p className="text-sm font-bold text-slate-900">{s.value}</p>
                                <p className="text-[10px] text-slate-500">{s.label}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Level Progress */}
                <div className="mt-5">
                    <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                        <span>
                            Seviye:{' '}
                            <span className={`font-semibold ${level.color}`}>{level.name}</span>
                        </span>
                        <span>
                            {nextLevel
                                ? `${nextLevel.min - totalPoints} puan kaldı → ${nextLevel.name}`
                                : 'Maksimum seviye'}
                        </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all duration-700 ${level.bar}`}
                            style={{ width: `${levelProgress}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 p-1 bg-secondary/50 rounded-xl border border-border w-fit">
                {(['badges', 'leaderboard'] as TabType[]).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            activeTab === tab
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-slate-500 hover:text-slate-900'
                        }`}
                    >
                        {tab === 'badges' ? '🏅 Rozetler' : '🏆 Liderlik'}
                    </button>
                ))}
            </div>

            {/* Badges Tab */}
            {activeTab === 'badges' && (
                <div>
                    <div className="flex items-center justify-between mb-4">
                        <p className="text-sm text-slate-500">
                            <span className="text-slate-900 font-semibold">{earnedIds.size}</span> /{' '}
                            {BADGE_DEFS.length} rozet kazanıldı
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Sparkles size={12} className="text-amber-600" />
                            Tümünü topla
                        </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {BADGE_DEFS.map((badge) => {
                            const earned = earnedIds.has(badge.id)
                            return (
                                <div
                                    key={badge.id}
                                    className={`relative p-4 rounded-2xl border transition-all ${
                                        earned
                                            ? `bg-gradient-to-br ${badge.gradient} ${badge.border} shadow-sm`
                                            : 'bg-slate-50 border-slate-200 opacity-55 hover:opacity-70'
                                    }`}
                                >
                                    {!earned && (
                                        <div className="absolute top-2.5 right-2.5">
                                            <Lock size={11} className="text-slate-500" />
                                        </div>
                                    )}
                                    {earned && (
                                        <div className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-400" />
                                    )}

                                    <div className="text-3xl mb-2.5">{badge.emoji}</div>
                                    <h4 className="text-sm font-semibold text-slate-900 mb-1">
                                        {badge.name}
                                    </h4>
                                    <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                                        {badge.desc}
                                    </p>
                                    <div className="flex items-center gap-1">
                                        <Zap size={10} className="fill-amber-500 text-amber-600" />
                                        <span className={`text-[11px] font-semibold ${badge.text}`}>
                                            {badge.points} puan
                                        </span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* Leaderboard Tab */}
            {activeTab === 'leaderboard' && (
                <div className="bg-secondary/50 rounded-2xl border border-border overflow-hidden">
                    {/* Header + period filter */}
                    <div className="p-5 border-b border-border flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Crown size={15} className="text-yellow-600" />
                            <h3 className="text-sm font-semibold text-slate-900">Liderlik Tablosu</h3>
                        </div>
                        <div className="flex gap-1 p-0.5 bg-slate-100 rounded-lg">
                            {(['all', 'monthly', 'weekly'] as LbPeriod[]).map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setLbPeriod(p)}
                                    className={`px-3 py-1 rounded-md text-[11px] font-medium transition-all ${
                                        lbPeriod === p
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-700'
                                    }`}
                                >
                                    {p === 'all' ? 'Tüm Zaman' : p === 'monthly' ? 'Bu Ay' : 'Bu Hafta'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {lbLoading ? (
                        <div className="flex items-center justify-center py-14">
                            <Loader2 size={22} className="animate-spin text-slate-500" />
                        </div>
                    ) : leaderboard.length === 0 ? (
                        <div className="p-10 text-center">
                            <Users size={32} className="text-slate-400 mx-auto mb-3" />
                            <p className="text-sm font-medium text-slate-500">Liderlik tablosu henüz boş</p>
                            <p className="text-xs text-slate-400 mt-1.5">
                                Görevleri tamamla ve rozet kazan — ilk sıraya çık.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border">
                            {leaderboard.map((entry, i) => {
                                const rank = i + 1
                                const initials = (entry.full_name || '?')
                                    .split(' ')
                                    .map((n: string) => n[0])
                                    .slice(0, 2)
                                    .join('')
                                    .toUpperCase()
                                return (
                                    <div
                                        key={entry.user_id}
                                        className={`flex items-center gap-4 px-5 py-3.5 ${
                                            rank === 1 ? 'bg-yellow-500/5' :
                                            rank === 2 ? 'bg-slate-500/5' :
                                            rank === 3 ? 'bg-amber-500/5' : ''
                                        }`}
                                    >
                                        <span className="text-lg w-7 text-center shrink-0">
                                            {MEDAL[rank] ?? (
                                                <span className="text-sm font-bold text-slate-400">{rank}</span>
                                            )}
                                        </span>
                                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500/30 to-violet-500/30 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                                            {initials}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold text-slate-900 truncate">
                                                {entry.full_name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {entry.total_badges ?? entry.badge_count ?? 0} rozet
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <Star size={12} className="fill-amber-400 text-amber-500" />
                                            <span className="text-sm font-bold text-slate-900">
                                                {(entry.total_points ?? 0).toLocaleString('tr-TR')}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
