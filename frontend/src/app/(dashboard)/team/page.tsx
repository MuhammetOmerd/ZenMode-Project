'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Users, UserPlus, Search, Loader2, AlertTriangle,
    MoreHorizontal, Activity, TrendingUp, Star,
    X, Check, BarChart3,
} from 'lucide-react'
import { usersApi } from '@/lib/api'

interface TeamUser {
    id: string
    name: string
    avatar_url?: string
    role?: string
    workload?: number
    workload_status?: string
    workload_color?: string
}

const STATUS_META: Record<string, { label: string; dot: string; badge: string }> = {
    available:  { label: 'Müsait',         dot: 'bg-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' },
    moderate:   { label: 'Orta',           dot: 'bg-amber-400',   badge: 'bg-amber-500/10 border-amber-500/20 text-amber-400' },
    busy:       { label: 'Yoğun',          dot: 'bg-orange-400',  badge: 'bg-orange-500/10 border-orange-500/20 text-orange-400' },
    overloaded: { label: 'Aşırı Yüklendi', dot: 'bg-red-400',     badge: 'bg-red-500/10 border-red-500/20 text-red-400' },
}

const BAR_COLOR: Record<string, string> = {
    available: 'bg-emerald-500',
    moderate:  'bg-amber-500',
    busy:      'bg-orange-500',
    overloaded:'bg-red-500',
}

function WorkloadBar({ value = 0, status = 'available' }: { value: number; status: string }) {
    return (
        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
                className={`h-full rounded-full transition-all duration-500 ${BAR_COLOR[status] ?? 'bg-zinc-500'}`}
                style={{ width: `${Math.min(100, value)}%` }}
            />
        </div>
    )
}

export default function TeamPage() {
    const [users, setUsers]       = useState<TeamUser[]>([])
    const [loading, setLoading]   = useState(true)
    const [error, setError]       = useState<string | null>(null)
    const [search, setSearch]     = useState('')
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [newMember, setNewMember] = useState({ name: '', role: '', avatar_url: '' })
    const [addLoading, setAddLoading] = useState(false)
    const [addSuccess, setAddSuccess] = useState(false)
    const [addError, setAddError]   = useState('')

    const fetchUsers = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await usersApi.list()
            setUsers(Array.isArray(data) ? data : [])
        } catch {
            setError('Ekip üyeleri yüklenirken hata oluştu.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { fetchUsers() }, [fetchUsers])

    const filtered = users.filter(
        (u) =>
            u.name?.toLowerCase().includes(search.toLowerCase()) ||
            u.role?.toLowerCase().includes(search.toLowerCase()),
    )

    const avgWorkload = users.length
        ? Math.round(users.reduce((s, u) => s + (u.workload ?? 0), 0) / users.length)
        : 0

    const statusCounts = users.reduce<Record<string, number>>((acc, u) => {
        const s = u.workload_status ?? 'available'
        acc[s] = (acc[s] ?? 0) + 1
        return acc
    }, {})

    const handleAdd = async () => {
        if (!newMember.name.trim()) return
        setAddLoading(true)
        setAddError('')
        try {
            await usersApi.create({
                name: newMember.name.trim(),
                role: newMember.role.trim() || undefined,
                avatar_url: newMember.avatar_url.trim() || undefined,
            })
            setAddSuccess(true)
            setNewMember({ name: '', role: '', avatar_url: '' })
            await fetchUsers()
            setTimeout(() => {
                setAddSuccess(false)
                setIsAddOpen(false)
            }, 1200)
        } catch {
            setAddError('Üye eklenirken hata oluştu.')
        } finally {
            setAddLoading(false)
        }
    }

    const summaryCards = [
        {
            label: 'Toplam Üye',
            value: users.length,
            icon: Users,
            bg: 'bg-blue-500/10',
            border: 'border-blue-500/20',
            text: 'text-blue-400',
        },
        {
            label: 'Müsait',
            value: statusCounts.available ?? 0,
            icon: Activity,
            bg: 'bg-emerald-500/10',
            border: 'border-emerald-500/20',
            text: 'text-emerald-400',
        },
        {
            label: 'Yoğun / Aşırı',
            value: (statusCounts.busy ?? 0) + (statusCounts.overloaded ?? 0),
            icon: TrendingUp,
            bg: 'bg-orange-500/10',
            border: 'border-orange-500/20',
            text: 'text-orange-400',
        },
        {
            label: 'Ort. İş Yükü',
            value: `%${avgWorkload}`,
            icon: BarChart3,
            bg: 'bg-violet-500/10',
            border: 'border-violet-500/20',
            text: 'text-violet-400',
        },
    ]

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Takım</h1>
                    <p className="text-zinc-400 text-sm mt-0.5">
                        {users.length} üye
                    </p>
                </div>
                <button
                    onClick={() => { setIsAddOpen(true); setAddError('') }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-500 transition-all"
                >
                    <UserPlus size={14} />
                    Üye Ekle
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {summaryCards.map((c) => (
                    <div
                        key={c.label}
                        className={`p-4 rounded-2xl border ${c.border} bg-secondary/50 flex items-center gap-3`}
                    >
                        <div className={`p-2 ${c.bg} rounded-xl border ${c.border}`}>
                            <c.icon size={15} className={c.text} />
                        </div>
                        <div>
                            <p className="text-[10px] text-zinc-500 uppercase tracking-wider">{c.label}</p>
                            <p className="text-lg font-bold text-white">{c.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Search */}
            <div className="relative">
                <Search
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                    type="text"
                    placeholder="İsim veya rol ara..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500/50 transition-colors"
                />
            </div>

            {/* Members */}
            {loading ? (
                <div className="flex items-center justify-center py-16">
                    <Loader2 className="animate-spin text-zinc-400" size={28} />
                </div>
            ) : error ? (
                <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 text-center">
                    <AlertTriangle size={24} className="text-red-400 mx-auto mb-2" />
                    <p className="text-sm text-red-400">{error}</p>
                    <button
                        onClick={fetchUsers}
                        className="mt-3 px-4 py-1.5 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400 hover:bg-red-500/20 transition-colors"
                    >
                        Tekrar Dene
                    </button>
                </div>
            ) : filtered.length === 0 ? (
                <div className="text-center py-16">
                    <Users size={32} className="text-zinc-700 mx-auto mb-3" />
                    <p className="text-sm font-medium text-zinc-400">
                        {search ? 'Sonuç bulunamadı' : 'Henüz ekip üyesi yok'}
                    </p>
                    {!search && (
                        <button
                            onClick={() => setIsAddOpen(true)}
                            className="mt-3 px-4 py-2 bg-blue-500/10 border border-blue-500/20 rounded-lg text-sm text-blue-400 hover:bg-blue-500/20 transition-colors"
                        >
                            İlk üyeyi ekle
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((member) => {
                        const status = member.workload_status ?? 'available'
                        const meta   = STATUS_META[status] ?? STATUS_META.available
                        const wl     = member.workload ?? 0

                        return (
                            <div
                                key={member.id}
                                className="bg-secondary/50 border border-border rounded-2xl p-5 hover:border-white/20 transition-all group"
                            >
                                <div className="flex items-start gap-3">
                                    {member.avatar_url ? (
                                        <img
                                            src={member.avatar_url}
                                            alt={member.name}
                                            className="w-11 h-11 rounded-xl border border-white/10 object-cover shrink-0"
                                        />
                                    ) : (
                                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 border border-white/10 flex items-center justify-center text-base font-bold text-white shrink-0">
                                            {member.name?.[0]?.toUpperCase() ?? '?'}
                                        </div>
                                    )}

                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <h3 className="text-sm font-semibold text-white truncate">
                                                {member.name}
                                            </h3>
                                            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                                        </div>
                                        <p className="text-xs text-zinc-500 truncate">
                                            {member.role ?? 'Üye'}
                                        </p>
                                    </div>

                                    <button className="p-1 text-zinc-600 hover:text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <MoreHorizontal size={14} />
                                    </button>
                                </div>

                                <div className="mt-4 space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] text-zinc-500 font-medium">
                                            İş Yükü
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <span
                                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${meta.badge}`}
                                            >
                                                {meta.label}
                                            </span>
                                            <span className="text-[11px] font-bold text-white">
                                                %{wl}
                                            </span>
                                        </div>
                                    </div>
                                    <WorkloadBar value={wl} status={status} />
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* Workload Overview */}
            {users.length > 0 && (
                <div className="bg-gradient-to-r from-emerald-500/10 to-blue-500/10 p-5 rounded-2xl border border-emerald-500/20">
                    <div className="flex items-center gap-2 mb-4">
                        <BarChart3 size={15} className="text-emerald-400" />
                        <h3 className="text-sm font-semibold text-white">Ekip İş Yükü Dağılımı</h3>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {Object.entries(STATUS_META).map(([key, meta]) => {
                            const count = statusCounts[key] ?? 0
                            const pct   = users.length ? Math.round((count / users.length) * 100) : 0
                            return (
                                <div key={key} className="text-center">
                                    <div className={`text-lg font-bold ${meta.dot.replace('bg-', 'text-')}`}>
                                        {count}
                                    </div>
                                    <p className="text-[11px] text-zinc-500 mt-0.5">{meta.label}</p>
                                    <p className="text-[10px] text-zinc-600">%{pct}</p>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* Add Member Modal */}
            {isAddOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-[hsl(222,84%,5%)] border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
                        <div className="flex items-center justify-between mb-5">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-blue-500/10 rounded-xl border border-blue-500/20">
                                    <UserPlus size={15} className="text-blue-400" />
                                </div>
                                <h2 className="text-base font-semibold text-white">Yeni Üye Ekle</h2>
                            </div>
                            <button
                                onClick={() => setIsAddOpen(false)}
                                className="p-1.5 text-zinc-500 hover:text-white transition-colors"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            {[
                                { key: 'name',       label: 'İsim *',    placeholder: 'Ahmet Yılmaz',            type: 'text' },
                                { key: 'role',       label: 'Rol',       placeholder: 'ör. Frontend Developer',  type: 'text' },
                                { key: 'avatar_url', label: 'Avatar URL', placeholder: 'https://...',             type: 'text' },
                            ].map((f) => (
                                <div key={f.key}>
                                    <label className="text-xs font-medium text-zinc-400 mb-1.5 block">
                                        {f.label}
                                    </label>
                                    <input
                                        type={f.type}
                                        value={newMember[f.key as keyof typeof newMember]}
                                        onChange={(e) =>
                                            setNewMember((p) => ({ ...p, [f.key]: e.target.value }))
                                        }
                                        placeholder={f.placeholder}
                                        className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500/50 transition-colors"
                                    />
                                </div>
                            ))}
                        </div>

                        {addError && (
                            <p className="mt-3 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                                {addError}
                            </p>
                        )}

                        <div className="flex gap-3 mt-5">
                            <button
                                onClick={() => setIsAddOpen(false)}
                                className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-zinc-400 hover:text-white transition-colors"
                            >
                                İptal
                            </button>
                            <button
                                onClick={handleAdd}
                                disabled={!newMember.name.trim() || addLoading}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {addLoading ? (
                                    <Loader2 size={14} className="animate-spin" />
                                ) : addSuccess ? (
                                    <><Check size={14} /> Eklendi!</>
                                ) : (
                                    <><UserPlus size={14} /> Ekle</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
