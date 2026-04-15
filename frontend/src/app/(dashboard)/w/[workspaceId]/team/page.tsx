'use client'
import React, { useState, useEffect, useCallback } from 'react'
import {
    Users, AlertTriangle, CheckCircle2, UserPlus, TrendingUp,
    Filter, Loader2, RefreshCw, Crown, ShieldCheck, Folder,
} from 'lucide-react'
import { teamsApi, profilesApi, TeamMember } from '@/lib/api'

interface WorkloadEntry {
    user_id: string
    workload_status: string
    active_tasks: number
    completed_this_week: number
    overdue_tasks: number
}
import { useWorkspaceStore } from '@/stores/workspace-store'
import NewMemberModal from '@/components/shared/NewMemberModal'

const WORKLOAD_STATUS_MAP: Record<string, { pct: number; color: string; label: string }> = {
    idle: { pct: 5, color: 'bg-slate-400', label: 'Boşta' },
    light: { pct: 25, color: 'bg-emerald-500', label: 'Hafif' },
    balanced: { pct: 50, color: 'bg-emerald-500', label: 'Dengeli' },
    heavy: { pct: 75, color: 'bg-amber-500', label: 'Yoğun' },
    overloaded: { pct: 95, color: 'bg-red-500', label: 'Kritik' },
}

const ROLE_LABELS: Record<string, { label: string; color: string; icon?: React.ReactNode }> = {
    owner: { label: 'Sahip', color: 'text-amber-600 bg-amber-50 border-amber-200', icon: <Crown size={10} /> },
    admin: { label: 'Yönetici', color: 'text-blue-600 bg-blue-50 border-blue-200', icon: <ShieldCheck size={10} /> },
    member: { label: 'Üye', color: 'text-slate-600 bg-slate-50 border-slate-200', icon: null },
}

function djb2(str: string): number {
    let hash = 5381
    for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
    return Math.abs(hash)
}

function getInitials(name: string) {
    const parts = (name || '?').split(' ')
    const initials = parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : parts[0][0]
    const AVATAR_COLORS = ['bg-blue-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500']
    const color = AVATAR_COLORS[djb2(name) % AVATAR_COLORS.length]
    return { initials: initials.toUpperCase(), color }
}

export default function WorkspaceTeamPage() {
    const { activeWorkspace } = useWorkspaceStore()
    const [members, setMembers] = useState<TeamMember[]>([])
    const [workload, setWorkload] = useState<WorkloadEntry[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [filterRole, setFilterRole] = useState('All')
    const [isAddModalOpen, setIsAddModalOpen] = useState(false)

    const teamId = activeWorkspace?.id

    const loadMembers = useCallback(async () => {
        if (!teamId) return
        setLoading(true)
        try {
            const [membersData, workloadData] = await Promise.all([
                teamsApi.getMembers(teamId).catch(() => []),
                profilesApi.workload(teamId).catch(() => ({ members: [] })),
            ])
            setMembers(membersData || [])
            setWorkload((workloadData as { members?: WorkloadEntry[] })?.members || [])
        } finally {
            setLoading(false)
        }
    }, [teamId])

    useEffect(() => { loadMembers() }, [loadMembers])

    const handleAddMember = async (email: string, role: string) => {
        if (!teamId) throw new Error('Aktif workspace bulunamadı.')
        await teamsApi.addMember(teamId, { email, role })
        await loadMembers()
    }

    const enriched = members.map((m) => {
        const wl = workload.find((w) => w.user_id === m.user_id) ?? {} as Partial<WorkloadEntry>
        const wlStatus = WORKLOAD_STATUS_MAP[wl.workload_status || 'idle']
        return {
            ...m,
            activeTasks: wl.active_tasks ?? 0,
            completedThisWeek: wl.completed_this_week ?? 0,
            overdueTasks: wl.overdue_tasks ?? 0,
            workloadPct: wlStatus.pct,
            workloadColor: wlStatus.color,
            workloadLabel: wlStatus.label,
        }
    })

    const filtered = enriched.filter((m) => {
        const matchSearch =
            (m.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (m.email || '').toLowerCase().includes(searchTerm.toLowerCase())
        const matchRole = filterRole === 'All' || m.role === filterRole
        return matchSearch && matchRole
    })

    const totalTasks = enriched.reduce((acc, m) => acc + m.activeTasks, 0)
    const avgWorkload = enriched.length ? Math.round(enriched.reduce((a, m) => a + m.workloadPct, 0) / enriched.length) : 0
    const overloadedCount = enriched.filter((m) => m.workloadPct >= 90).length

    if (loading) return (
        <div className="h-full flex items-center justify-center">
            <Loader2 size={32} className="animate-spin text-blue-500" />
        </div>
    )

    return (
        <div className="h-full flex flex-col pt-0 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Header */}
            <div className="flex justify-between items-center mb-6 px-1">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center text-white shadow-sm">
                        <Users size={18} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900">{activeWorkspace?.name || 'Takım'} - Üyeler</h1>
                        <p className="text-xs text-slate-400">{members.length} üye</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={loadMembers} className="flex items-center gap-2 px-3 py-2 bg-secondary/50 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-100 transition-colors">
                        <RefreshCw size={14} />
                    </button>
                    <button onClick={() => setIsAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm ring-1 ring-blue-500/30">
                        <UserPlus size={15} /> Üye Ekle
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 px-1 shrink-0">
                {[
                    { icon: <Users size={18} />, label: 'Toplam Üye', value: members.length, color: 'blue' },
                    { icon: <TrendingUp size={18} />, label: 'Ort. İş Yükü', value: `%${avgWorkload}`, color: 'amber' },
                    { icon: <AlertTriangle size={18} />, label: 'Kritik', value: `${overloadedCount} kişi`, color: 'red' },
                    { icon: <CheckCircle2 size={18} />, label: 'Aktif Görev', value: totalTasks, color: 'emerald' },
                ].map(({ icon, label, value, color }) => (
                    <div key={label} className="bg-secondary/50 p-4 rounded-2xl border border-border shadow-sm hover:border-blue-200 transition-colors group">
                        <div className={`bg-${color}-500/10 p-2 rounded-xl border border-${color}-500/20 text-${color}-600 w-fit mb-3 group-hover:scale-110 transition-transform`}>{icon}</div>
                        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">{label}</p>
                        <div className="text-xl font-bold text-slate-900">{value}</div>
                    </div>
                ))}
            </div>

            {/* Members table */}
            <div className="flex-1 bg-secondary/50 rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col mx-1">
                <div className="p-4 border-b border-border bg-slate-50 flex flex-col sm:flex-row justify-between items-center gap-3">
                    <div className="relative w-full sm:w-72">
                        <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input type="text" className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg bg-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/10" placeholder="İsim veya e-posta ara..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    </div>
                    <div className="relative w-full sm:w-44">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <select className="block w-full pl-10 pr-8 py-2 border border-slate-200 rounded-lg bg-white text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/10 appearance-none" value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
                            <option value="All">Tüm Roller</option>
                            <option value="owner">Sahip</option>
                            <option value="admin">Yönetici</option>
                            <option value="member">Üye</option>
                        </select>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-secondary/50 sticky top-0 z-10 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                            <tr>
                                <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[30%]">Çalışan</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Rol</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">İş Yükü</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center">Aktif</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center">Bu Hafta</th>
                                <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right">Gecikme</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {filtered.map((m) => {
                                const { initials, color } = getInitials(m.full_name || m.email || '?')
                                const roleInfo = ROLE_LABELS[m.role] || ROLE_LABELS.member
                                return (
                                    <tr key={m.id} className="hover:bg-slate-50 transition-colors cursor-pointer">
                                        <td className="py-4 px-6">
                                            <div className="flex items-center gap-4">
                                                <div className={`h-9 w-9 rounded-full ${color} flex items-center justify-center text-white text-sm font-bold shrink-0`}>{initials}</div>
                                                <div>
                                                    <div className="font-semibold text-slate-900 text-sm">{m.full_name || 'İsimsiz'}</div>
                                                    <div className="text-[12px] text-slate-400">{m.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${roleInfo.color}`}>
                                                {roleInfo.icon} {roleInfo.label}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6">
                                            <div className="flex items-center gap-3">
                                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden max-w-[100px]">
                                                    <div className={`h-full rounded-full ${m.workloadColor}`} style={{ width: `${m.workloadPct}%` }} />
                                                </div>
                                                <span className="text-xs font-medium text-slate-500 w-14">{m.workloadLabel}</span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 text-center"><span className="text-sm font-bold text-slate-900">{m.activeTasks}</span></td>
                                        <td className="py-4 px-6 text-center"><span className="text-sm font-semibold text-emerald-600">{m.completedThisWeek}</span></td>
                                        <td className="py-4 px-6 text-right">
                                            {m.overdueTasks > 0
                                                ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full"><AlertTriangle size={10} /> {m.overdueTasks}</span>
                                                : <span className="text-xs text-slate-300">—</span>
                                            }
                                        </td>
                                    </tr>
                                )
                            })}
                            {filtered.length === 0 && (
                                <tr><td colSpan={6} className="py-12 text-center"><Users size={28} className="mx-auto text-slate-200 mb-3" /><p className="text-sm text-slate-400">Üye bulunamadı.</p></td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <NewMemberModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onAdd={handleAddMember} />
        </div>
    )
}
