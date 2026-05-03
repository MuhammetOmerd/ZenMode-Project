'use client'

/**
 * UserBadges.tsx
 *
 * Animasyonlu Kullanıcı Rozet (Badge) Sistemi
 * ---------------------------------------------------
 * • İstatistikleri YALNIZCA mevcut API endpoint'lerinden OKUR
 *   (tasksApi.stats + dashboardApi.summary).
 * • Kullanıcı veritabanına hiçbir şey yazılmaz / güncellenmez.
 * • Sanal eşikler (thresholds) tamamen frontend'de hesaplanır.
 * • Kazanılan rozetler Framer Motion spring / rotate animasyonu
 *   ile ekrana "sekerek" veya "dönerek" gelir.
 * • Üstüne gelindiğinde rozetin anlamını gösteren tooltip açılır.
 */

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { tasksApi, dashboardApi } from '@/lib/api'
import { Loader2 } from 'lucide-react'
import { useWorkspaceStore } from '@/stores/workspace-store'

// ─── Rozet Tanımları ────────────────────────────────────────────────────────
// Her rozet tamamen sanal bir hedefe dayanır.
// "condition" → frontend'de hesaplanan istatistiklerden türetilir; DB'ye yazılmaz.

interface BadgeDef {
    id: string
    emoji: string
    name: string
    /** Tooltip'te gösterilecek açıklama */
    description: string
    /** Hangi metrik kaç olduğunda kazanılır */
    threshold: number
    /** Hangi metrik kullanılacak */
    metric: 'completedTasks' | 'totalTasks' | 'healthScore' | 'inProgressTasks' | 'completionRate'
    /** Gradient renk paleti */
    gradient: string
    borderColor: string
    glowColor: string
    /** Animasyon varyantı */
    animVariant: 'bounce' | 'spin' | 'pulse'
}

const BADGE_DEFS: BadgeDef[] = [
    {
        id: 'first_step',
        emoji: '🚀',
        name: 'İlk Adım',
        description: 'İlk görevini tamamladın! Yolculuk başlıyor.',
        threshold: 1,
        metric: 'completedTasks',
        gradient: 'from-blue-500/30 to-cyan-500/20',
        borderColor: 'border-blue-500/40',
        glowColor: 'shadow-blue-500/30',
        animVariant: 'bounce',
    },
    {
        id: 'fast_runner',
        emoji: '⚡',
        name: 'Hızlı Koşucu',
        description: '10 görevi tamamla — hız senden sorulur!',
        threshold: 10,
        metric: 'completedTasks',
        gradient: 'from-amber-500/30 to-yellow-500/20',
        borderColor: 'border-amber-500/40',
        glowColor: 'shadow-amber-500/30',
        animVariant: 'spin',
    },
    {
        id: 'productivity_beast',
        emoji: '🔥',
        name: 'Üretkenlik Canavarı',
        description: '25 görevi tamamla — sen durdurulamazsın!',
        threshold: 25,
        metric: 'completedTasks',
        gradient: 'from-orange-500/30 to-red-500/20',
        borderColor: 'border-orange-500/40',
        glowColor: 'shadow-orange-500/30',
        animVariant: 'bounce',
    },
    {
        id: 'task_master',
        emoji: '👑',
        name: 'Görev Ustası',
        description: '50 görevi tamamla — gerçek bir usta!',
        threshold: 50,
        metric: 'completedTasks',
        gradient: 'from-yellow-500/30 to-amber-500/20',
        borderColor: 'border-yellow-500/40',
        glowColor: 'shadow-yellow-500/30',
        animVariant: 'spin',
    },
    {
        id: 'healthy_team',
        emoji: '💎',
        name: 'Sağlıklı Ekip',
        description: 'Proje sağlık skoru 80\'in üzerine çıktı. Ekip mükemmel!',
        threshold: 80,
        metric: 'healthScore',
        gradient: 'from-emerald-500/30 to-green-500/20',
        borderColor: 'border-emerald-500/40',
        glowColor: 'shadow-emerald-500/30',
        animVariant: 'pulse',
    },
]

// ─── Animasyon Varyantları ───────────────────────────────────────────────────

const badgeEntryVariants = {
    hidden: { opacity: 0, scale: 0, rotate: -30 },
    visible: (variant: string) => ({
        opacity: 1,
        scale: 1,
        rotate: 0,
        transition:
            variant === 'spin'
                ? { type: 'spring', stiffness: 260, damping: 12, duration: 0.7 }
                : variant === 'bounce'
                ? { type: 'spring', stiffness: 400, damping: 10 }
                : { type: 'spring', stiffness: 200, damping: 15 },
    }),
}

const emojiAnimVariants = {
    bounce: {
        y: [0, -8, 0, -4, 0],
        transition: { duration: 1.2, repeat: Infinity, repeatDelay: 3, ease: 'easeInOut' },
    },
    spin: {
        rotate: [0, 360],
        transition: { duration: 1.8, repeat: Infinity, repeatDelay: 4, ease: 'linear' },
    },
    pulse: {
        scale: [1, 1.15, 1],
        transition: { duration: 1.4, repeat: Infinity, repeatDelay: 2, ease: 'easeInOut' },
    },
}

// ─── Tooltip Bileşeni ────────────────────────────────────────────────────────

function BadgeTooltip({ badge, isEarned }: { badge: BadgeDef; isEarned: boolean }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.92 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 z-50 pointer-events-none"
        >
            <div className="relative bg-[#0f1117] border border-white/15 rounded-xl p-3 min-w-[180px] max-w-[220px] shadow-2xl text-center">
                {/* Arrow */}
                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-white/15" />
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-[-1px] border-[3px] border-transparent border-t-[#0f1117]" />

                <p className="text-xs font-bold text-white mb-1">{badge.name}</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{badge.description}</p>
                {!isEarned && (
                    <p className="text-[10px] text-zinc-600 mt-1.5">
                        Henüz kazanılmadı
                    </p>
                )}
                {isEarned && (
                    <p className="text-[10px] text-emerald-400 font-semibold mt-1.5">
                        ✓ Kazanıldı!
                    </p>
                )}
            </div>
        </motion.div>
    )
}

// ─── Tekil Rozet Kartı ───────────────────────────────────────────────────────

function BadgeCard({ badge, isEarned, index }: { badge: BadgeDef; isEarned: boolean; index: number }) {
    const [hovered, setHovered] = useState(false)

    return (
        <motion.div
            className="relative"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
        >
            <motion.div
                custom={badge.animVariant}
                variants={badgeEntryVariants}
                initial="hidden"
                animate="visible"
                transition={{ delay: index * 0.08 }}
                className={`relative flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all duration-300 cursor-default select-none ${
                    isEarned
                        ? `bg-gradient-to-br ${badge.gradient} ${badge.borderColor} shadow-lg ${badge.glowColor}`
                        : 'bg-white/[0.025] border-white/[0.07] opacity-40 grayscale'
                }`}
            >
                {/* Earned glow ring */}
                {isEarned && (
                    <div
                        className={`absolute inset-0 rounded-2xl ring-1 ring-white/10 pointer-events-none`}
                    />
                )}

                {/* Emoji with continuous animation */}
                <motion.span
                    className="text-3xl"
                    animate={isEarned ? emojiAnimVariants[badge.animVariant] : {}}
                >
                    {badge.emoji}
                </motion.span>

                <p className="text-[12px] font-semibold text-white text-center leading-tight">
                    {badge.name}
                </p>

                {/* Lock icon for unearned */}
                {!isEarned && (
                    <div className="absolute top-2 right-2 text-zinc-700 text-xs">🔒</div>
                )}

                {/* Earned check */}
                {isEarned && (
                    <div className="absolute top-2 right-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-400 shadow shadow-emerald-500/50" />
                    </div>
                )}
            </motion.div>

            {/* Tooltip */}
            <AnimatePresence>
                {hovered && <BadgeTooltip badge={badge} isEarned={isEarned} />}
            </AnimatePresence>
        </motion.div>
    )
}

// ─── İstatistik → Metric Eşleme ─────────────────────────────────────────────

interface Stats {
    completedTasks: number
    totalTasks: number
    inProgressTasks: number
    healthScore: number
    completionRate: number
}

function resolveMetric(stats: Stats, metric: BadgeDef['metric']): number {
    switch (metric) {
        case 'completedTasks':   return stats.completedTasks
        case 'totalTasks':       return stats.totalTasks
        case 'inProgressTasks':  return stats.inProgressTasks
        case 'healthScore':      return stats.healthScore
        case 'completionRate':   return stats.completionRate
        default:                 return 0
    }
}

// ─── Ana Export Bileşeni ─────────────────────────────────────────────────────

/**
 * UserBadges
 *
 * Kullanımı:
 *   <UserBadges />
 *
 * Herhangi bir prop almaz.
 * İstatistikleri mevcut API'den OKUR; hiçbir şey YAZMAZ.
 */
export default function UserBadges() {
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id ?? ''
    const [stats, setStats] = useState<Stats | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (!teamId) {
            setLoading(false)
            setError('Workspace bulunamadi')
            return
        }

        let cancelled = false

        const fetchStats = async () => {
            try {
                // Sadece okuma — hiçbir şey yazmıyoruz
                const [taskStats, summary] = await Promise.all([
                    tasksApi.stats(teamId),
                    dashboardApi.summary(teamId),
                ])

                if (cancelled) return

                const done: number = taskStats?.completed ?? 0
                const total: number = taskStats?.total ?? 0
                const inProgress: number = Math.max(0, total - done)

                // Sağlık skoru: summary.health.score (string → number)
                const rawScore = summary?.health?.score ?? '0'
                const healthScore = parseFloat(String(rawScore).replace('%', '')) || 0

                const completionRate: number =
                    total > 0 ? Math.round((done / total) * 100) : 0

                setStats({
                    completedTasks: done,
                    totalTasks: total,
                    inProgressTasks: inProgress,
                    healthScore,
                    completionRate,
                })
            } catch {
                if (!cancelled) setError('İstatistikler yüklenemedi')
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        fetchStats()
        return () => { cancelled = true }
    }, [teamId])

    if (loading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 size={22} className="animate-spin text-zinc-500" />
            </div>
        )
    }

    if (error || !stats) {
        return (
            <p className="text-xs text-zinc-500 text-center py-6">
                {error ?? 'Rozetler yüklenemedi'}
            </p>
        )
    }

    const earnedCount = BADGE_DEFS.filter(
        (b) => resolveMetric(stats, b.metric) >= b.threshold
    ).length

    return (
        <div className="space-y-4">
            {/* Başlık satırı */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-sm font-semibold text-white">Rozetlerim</h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                        {earnedCount} / {BADGE_DEFS.length} rozet kazanıldı
                    </p>
                </div>

                {/* İlerleme çubuğu */}
                <div className="flex items-center gap-2">
                    <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                            className="h-full bg-gradient-to-r from-blue-500 to-violet-500 rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${(earnedCount / BADGE_DEFS.length) * 100}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut' }}
                        />
                    </div>
                    <span className="text-[10px] text-zinc-500">
                        {Math.round((earnedCount / BADGE_DEFS.length) * 100)}%
                    </span>
                </div>
            </div>

            {/* Rozet Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                {BADGE_DEFS.map((badge, i) => {
                    const current = resolveMetric(stats, badge.metric)
                    const isEarned = current >= badge.threshold
                    return (
                        <BadgeCard
                            key={badge.id}
                            badge={badge}
                            isEarned={isEarned}
                            index={i}
                        />
                    )
                })}
            </div>

            {/* İstatistik özeti — tamamen salt okunur */}
            <div className="grid grid-cols-3 gap-2 pt-2">
                {[
                    { label: 'Tamamlanan', value: stats.completedTasks, suffix: 'görev' },
                    { label: 'Tamamlanma', value: stats.completionRate, suffix: '%' },
                    { label: 'Sağlık Skoru', value: Math.round(stats.healthScore), suffix: 'puan' },
                ].map((s) => (
                    <div
                        key={s.label}
                        className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5 text-center"
                    >
                        <p className="text-base font-bold text-white">
                            {s.value}
                            <span className="text-[10px] text-zinc-500 ml-0.5">{s.suffix}</span>
                        </p>
                        <p className="text-[10px] text-zinc-600 mt-0.5">{s.label}</p>
                    </div>
                ))}
            </div>
        </div>
    )
}


