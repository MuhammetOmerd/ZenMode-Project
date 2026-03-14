'use client'

import { useState, useEffect } from 'react'
import {
    Trophy, Zap, Award, Flame, Users, TrendingUp,
    Loader2, Lock, Star, Crown, Target, Sparkles,
} from 'lucide-react'
import { rewardsApi } from '@/lib/api'

const BADGE_DEFS = [
    {
        id: 'top_performer',
        emoji: '🌟',
        name: 'Ayın Elemanı',
        desc: 'En yüksek aylık skoru al',
        points: 500,
        gradient: 'from-yellow-500/20 to-amber-500/20',
        border: 'border-yellow-500/30',
        text: 'text-yellow-400',
    },
    {
        id: 'team_player',
        emoji: '🤝',
        name: 'Takım Oyuncusu',
        desc: '10 görevi takım üyesiyle tamamla',
        points: 300,
        gradient: 'from-blue-500/20 to-indigo-500/20',
        border: 'border-blue-500/30',
        text: 'text-blue-400',
    },
    {
        id: 'speed_solver',
        emoji: '⚡',
        name: 'Hızlı Çözücü',
        desc: 'Bir görevi 2 saat içinde tamamla',
        points: 200,
        gradient: 'from-amber-500/20 to-orange-500/20',
        border: 'border-amber-500/30',
        text: 'text-amber-400',
    },
    {
        id: 'consistent',
        emoji: '🎯',
        name: 'Tutarlı Performans',
        desc: '7 gün üst üste rapor gir',
        points: 400,
        gradient: 'from-emerald-500/20 to-green-500/20',
        border: 'border-emerald-500/30',
        text: 'text-emerald-400',
    },
    {
        id: 'innovator',
        emoji: '💡',
        name: 'Yenilikçi',
        desc: '5 yeni öneri sun ve kabul ettir',
        points: 250,
        gradient: 'from-violet-500/20 to-purple-500/20',
        border: 'border-violet-500/30',
        text: 'text-violet-400',
    },
    {
        id: 'mentor',
        emoji: '🏅',
        name: 'Mentor',
        desc: '3 farklı takım üyesine yardım et',
        points: 350,
        gradient: 'from-rose-500/20 to-pink-500/20',
        border: 'border-rose-500/30',
        text: 'text-rose-400',
    },
    {
        id: 'streak_7',
        emoji: '🔥',
        name: '7 Günlük Seri',
        desc: '7 gün üst üste görev tamamla',
        points: 150,
        gradient: 'from-orange-500/20 to-red-500/20',
        border: 'border-orange-500/30',
        text: 'text-orange-400',
    },
    {
        id: 'perfect_week',
        emoji: '💎',
        name: 'Mükemmel Hafta',
        desc: 'Haftalık tüm hedefleri eksiksiz tamamla',
        points: 600,
        gradient: 'from-cyan-500/20 to-blue-500/20',
        border: 'border-cyan-500/30',
        text: 'text-cyan-400',
    },
]

const LEVEL_THRESHOLDS = [
    { name: 'Başlangıç', min: 0, max: 499, color: 'text-zinc-400', bar: 'bg-zinc-500' },
    { name: 'Orta', min: 500, max: 999, color: 'text-blue-400', bar: 'bg-blue-500' },
    { name: 'İleri', min: 1000, max: 1999, color: 'text-violet-400', bar: 'bg-violet-500' },
    { name: 'Uzman', min: 2000, max: 4999, color: 'text-amber-400', bar: 'bg-amber-500' },
    { name: 'Efsane', min: 5000, max: Infinity, color: 'text-yellow-400', bar: 'bg-gradient-to-r from-yellow-500 to-amber-500' },
]

function getLevel(points: number) {
    return LEVEL_THRESHOLDS.find((l) => points >= l.min && points <= l.max) ?? LEVEL_THRESHOLDS[0]
}

type TabType = 'badges' | 'leaderboard'

export default function RewardsPage() {
    const [myRewards, setMyRewards] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState<TabType>('badges')

    useEffect(() => {
        rewardsApi
            .myRewards()
            .then((r) => setMyRewards(r || []))
            .catch(() => setMyRewards([]))
            .finally(() => setLoading(false))
    }, [])

    const totalPoints = myRewards.reduce((s: number, r: any) => s + (r.points ?? 0), 0)
    const earnedIds = new Set(myRewards.map((r: any) => r.badge_type))
    const level = getLevel(totalPoints)
    const nextLevel = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.indexOf(level) + 1]
    const levelProgress = nextLevel
        ? Math.min(100, ((totalPoints - level.min) / (level.max - level.min)) * 100)
        : 100

    const quickStats = [
        { label: 'Bu Hafta', value: '+0 puan', icon: TrendingUp, color: 'text-emerald-400' },
        { label: 'Rozetler', value: `${earnedIds.size} / ${BADGE_DEFS.length}`, icon: Award, color: 'text-violet-400' },
        { label: 'Aktif Seri', value: '0 gün', icon: Flame, color: 'text-orange-400' },
    ]

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-white">Ödüller & Rozetler</h1>
                <p className="text-zinc-400 text-sm mt-0.5">Başarılarını takip et ve liderlik tablosuna çık</p>
            </div>

            {/* Points Hero Card */}
            <div className="bg-gradient-to-r from-yellow-500/10 via-amber-500/10 to-orange-500/10 p-6 rounded-2xl border border-yellow-500/20">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-5">
                        <div className="w-16 h-16 rounded-2xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center shrink-0">
                            <Trophy size={28} className="text-yellow-400" />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                                Toplam Puan
                            </p>
                            <p className="text-4xl font-bold text-white">
                                {totalPoints.toLocaleString('tr-TR')}
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                                <span
                                    className={`text-xs px-2.5 py-0.5 bg-white/10 border border-white/10 rounded-full font-semibold ${level.color}`}
                                >
                                    {level.name}
                                </span>
                                <span className="text-xs text-zinc-500">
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
                                <p className="text-sm font-bold text-white">{s.value}</p>
                                <p className="text-[10px] text-zinc-500">{s.label}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Level Progress */}
                <div className="mt-5">
                    <div className="flex justify-between text-xs text-zinc-500 mb-1.5">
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
                    <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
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
                                : 'text-zinc-400 hover:text-white'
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
                        <p className="text-sm text-zinc-400">
                            <span className="text-white font-semibold">{earnedIds.size}</span> /{' '}
                            {BADGE_DEFS.length} rozet kazanıldı
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                            <Sparkles size={12} className="text-amber-400" />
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
                                            : 'bg-white/[0.02] border-white/10 opacity-55 hover:opacity-70'
                                    }`}
                                >
                                    {!earned && (
                                        <div className="absolute top-2.5 right-2.5">
                                            <Lock size={11} className="text-zinc-600" />
                                        </div>
                                    )}
                                    {earned && (
                                        <div className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-400" />
                                    )}

                                    <div className="text-3xl mb-2.5">{badge.emoji}</div>
                                    <h4 className="text-sm font-semibold text-white mb-1">
                                        {badge.name}
                                    </h4>
                                    <p className="text-[11px] text-zinc-500 leading-relaxed mb-3">
                                        {badge.desc}
                                    </p>
                                    <div className="flex items-center gap-1">
                                        <Zap size={10} className="fill-amber-400 text-amber-400" />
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
                    <div className="p-5 border-b border-border flex items-center gap-2">
                        <Crown size={15} className="text-yellow-400" />
                        <h3 className="text-sm font-semibold text-white">Liderlik Tablosu</h3>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-14">
                            <Loader2 size={22} className="animate-spin text-zinc-500" />
                        </div>
                    ) : (
                        <div className="p-6 text-center">
                            <Users size={32} className="text-zinc-700 mx-auto mb-3" />
                            <p className="text-sm font-medium text-zinc-400">
                                Liderlik tablosu henüz boş
                            </p>
                            <p className="text-xs text-zinc-600 mt-1.5 max-w-xs mx-auto">
                                Görevleri tamamla ve günlük rapor gir — ilk sıraya çık.
                            </p>

                            {/* Placeholder rows */}
                            <div className="mt-6 space-y-2 text-left max-w-sm mx-auto">
                                {[1, 2, 3].map((rank) => (
                                    <div
                                        key={rank}
                                        className="flex items-center gap-3 p-3 bg-white/[0.02] border border-white/5 rounded-xl opacity-40"
                                    >
                                        <span className="text-sm font-bold text-zinc-600 w-5 text-center">
                                            {rank}
                                        </span>
                                        <div className="w-8 h-8 rounded-full bg-white/10" />
                                        <div className="flex-1">
                                            <div className="h-2 bg-white/10 rounded w-24 mb-1" />
                                            <div className="h-1.5 bg-white/5 rounded w-16" />
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Star size={11} className="text-amber-600" />
                                            <span className="text-xs text-zinc-600">0</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
