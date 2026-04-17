'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { Loader2, ChevronRight, Crown, ExternalLink, Plus } from 'lucide-react'
import { teamsApi, TeamDetail } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useAuthStore } from '@/stores/auth-store'

const WORKSPACE_COLORS = [
    'bg-blue-500', 'bg-violet-500', 'bg-emerald-500',
    'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500',
]

function djb2(str: string): number {
    let hash = 5381
    for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
    return Math.abs(hash)
}
function workspaceColor(name: string) {
    return WORKSPACE_COLORS[djb2(name) % WORKSPACE_COLORS.length]
}

// Basit modül-seviyesi cache — flyout kapanıp açıldığında tekrar fetch atmaz
let _cache: TeamDetail[] | null = null

interface WorkspaceFlyoutProps {
    anchorY: number       // viewport Y — flyout'un üst konumu
    sidebarWidth: number  // 64 px (collapsed) veya 256 px (open)
    onMouseEnter: () => void
    onMouseLeave: () => void
}

export function WorkspaceFlyout({ anchorY, sidebarWidth, onMouseEnter, onMouseLeave }: WorkspaceFlyoutProps) {
    const router = useRouter()
    const { user } = useAuthStore()
    const { setActiveWorkspace, activeWorkspace } = useWorkspaceStore()
    const [teams, setTeams] = useState<TeamDetail[]>(_cache ?? [])
    const [loading, setLoading] = useState(_cache === null)

    useEffect(() => {
        if (_cache !== null) return
        let cancelled = false
        teamsApi.list()
            .then(data => {
                if (cancelled) return
                _cache = data || []
                setTeams(_cache)
                setLoading(false)
            })
            .catch(() => {
                if (!cancelled) setLoading(false)
            })
        return () => { cancelled = true }
    }, [])

    const handleEnter = (team: TeamDetail) => {
        const role = team.owner_id === user?.id
            ? 'owner'
            : (team.members?.find((m) => m.user_id === user?.id)?.role ?? 'member')

        setActiveWorkspace({
            id: team.id,
            name: team.name,
            role,
            industry: team.industry,
            member_count: team.member_count,
        })
        router.push(`/w/${team.id}/dashboard`)
    }

    // Flyout'u viewport içinde tut
    const PANEL_HEIGHT = loading ? 120 : Math.min(teams.length * 56 + 96, 380)
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900
    const top = Math.min(Math.max(anchorY - 4, 8), viewportH - PANEL_HEIGHT - 8)
    const left = sidebarWidth + 8

    const content = (
        <motion.div
            style={{ position: 'fixed', top, left, width: 244, zIndex: 9999 }}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            initial={{ opacity: 0, x: -12, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -8, scale: 0.96 }}
            transition={{ type: 'spring', damping: 22, stiffness: 320, mass: 0.6 }}
            className="
                bg-white dark:bg-[#16161a]
                border border-slate-200 dark:border-white/[0.08]
                rounded-2xl shadow-2xl shadow-slate-900/10 dark:shadow-black/40
                overflow-hidden
            "
        >
            {/* Başlık */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-white/[0.06]">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Çalışma Alanları
                </span>
                {!loading && (
                    <span className="text-[10px] font-semibold bg-slate-100 dark:bg-white/[0.06] text-slate-400 dark:text-slate-500 px-1.5 py-0.5 rounded-full">
                        {teams.length}
                    </span>
                )}
            </div>

            {/* Liste */}
            <div className="max-h-[280px] overflow-y-auto py-1">
                {loading ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 size={18} className="animate-spin text-violet-400" />
                    </div>
                ) : teams.length === 0 ? (
                    <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-6">
                        Henüz workspace yok
                    </p>
                ) : (
                    teams.map((team) => {
                        const color = workspaceColor(team.name)
                        const isOwner = team.owner_id === user?.id
                        const isActive = activeWorkspace?.id === team.id
                        return (
                            <button
                                key={team.id}
                                onClick={() => handleEnter(team)}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 transition-colors group text-left ${
                                    isActive
                                        ? 'bg-violet-50 dark:bg-violet-500/10'
                                        : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                                }`}
                            >
                                {/* Avatar */}
                                <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-sm`}>
                                    <span className="text-white font-bold text-[11px]">
                                        {team.name.substring(0, 2).toUpperCase()}
                                    </span>
                                </div>

                                {/* İsim + üye */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1">
                                        <p className={`text-[13px] font-semibold truncate ${
                                            isActive
                                                ? 'text-violet-700 dark:text-violet-400'
                                                : 'text-slate-800 dark:text-slate-100'
                                        }`}>
                                            {team.name}
                                        </p>
                                        {isOwner && (
                                            <Crown size={10} className="text-amber-500 shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                        {team.member_count} üye
                                    </p>
                                </div>

                                {/* Ok ikonu */}
                                <ChevronRight
                                    size={13}
                                    className={`shrink-0 transition-all ${
                                        isActive
                                            ? 'text-violet-500'
                                            : 'text-slate-300 dark:text-slate-600 group-hover:text-violet-500 group-hover:translate-x-0.5'
                                    }`}
                                />
                            </button>
                        )
                    })
                )}
            </div>

            {/* Alt footer */}
            <div className="border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-2 divide-x divide-slate-100 dark:divide-white/[0.06]">
                <button
                    onClick={() => router.push('/workspaces')}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
                >
                    <ExternalLink size={11} />
                    Tümünü Gör
                </button>
                <button
                    onClick={() => router.push('/workspaces')}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
                >
                    <Plus size={11} />
                    Yeni Ekle
                </button>
            </div>
        </motion.div>
    )

    if (typeof document === 'undefined') return null
    return createPortal(content, document.body)
}
