'use client'
import React, { useState, useEffect, useCallback } from 'react';
import {
    Users, AlertTriangle, CheckCircle2, UserPlus, TrendingUp,
    Filter, Loader2, RefreshCw, Plus, Folder, ArrowLeft, Trash2,
    Crown, ShieldCheck,
} from 'lucide-react';
import { teamsApi, profilesApi, Team, TeamMember } from '@/lib/api';

interface WorkloadEntry {
    user_id: string;
    workload_status: string;
    active_tasks: number;
    completed_this_week: number;
    overdue_tasks: number;
}
import NewMemberModal from '@/components/shared/NewMemberModal';
import CreateTeamWizard from '@/components/shared/CreateTeamWizard';

// ── Constants ────────────────────────────────────────────────────────────────

const WORKLOAD_STATUS_MAP: Record<string, { pct: number; color: string; label: string }> = {
    idle:       { pct: 5,  color: 'bg-slate-400',   label: 'Boşta' },
    light:      { pct: 25, color: 'bg-emerald-500', label: 'Hafif' },
    balanced:   { pct: 50, color: 'bg-emerald-500', label: 'Dengeli' },
    heavy:      { pct: 75, color: 'bg-amber-500',   label: 'Yoğun' },
    overloaded: { pct: 95, color: 'bg-red-500',     label: 'Kritik' },
};

const ROLE_LABELS: Record<string, { label: string; color: string; icon?: React.ReactNode }> = {
    owner:  { label: 'Sahip',    color: 'text-amber-600 bg-amber-50 border-amber-200',  icon: <Crown size={10} /> },
    admin:  { label: 'Yönetici', color: 'text-blue-600 bg-blue-50 border-blue-200',     icon: <ShieldCheck size={10} /> },
    member: { label: 'Üye',      color: 'text-slate-600 bg-slate-50 border-slate-200',  icon: null },
};

const WORKSPACE_COLORS = [
    'bg-blue-500', 'bg-violet-500', 'bg-emerald-500',
    'bg-amber-500', 'bg-rose-500',  'bg-cyan-500', 'bg-indigo-500',
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function djb2(str: string): number {
    let hash = 5381
    for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
    return Math.abs(hash)
}

function getInitials(name: string) {
    const parts = (name || '?').split(' ');
    const initials = parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : parts[0][0];
    const AVATAR_COLORS = ['bg-blue-500','bg-violet-500','bg-emerald-500','bg-amber-500','bg-rose-500','bg-cyan-500'];
    const color = AVATAR_COLORS[djb2(name) % AVATAR_COLORS.length];
    return { initials: initials.toUpperCase(), color };
}

function workspaceColor(name: string) {
    return WORKSPACE_COLORS[djb2(name) % WORKSPACE_COLORS.length];
}

function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Bugün oluşturuldu';
    if (days === 1) return 'Dün güncellendi';
    if (days < 7)  return `${days} gün önce`;
    if (days < 30) return `${Math.floor(days / 7)} hafta önce`;
    return `${Math.floor(days / 30)} ay önce`;
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function TeamPage() {
    const [teams, setTeams]               = useState<Team[]>([]);
    const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
    const [members, setMembers]           = useState<TeamMember[]>([]);
    const [workload, setWorkload]         = useState<WorkloadEntry[]>([]);
    const [loading, setLoading]           = useState(true);
    const [membersLoading, setMembersLoading] = useState(false);
    const [error, setError]               = useState('');
    const [searchTerm, setSearchTerm]     = useState('');
    const [filterRole, setFilterRole]     = useState('All');
    const [isAddModalOpen, setIsAddModalOpen]       = useState(false);
    const [isWizardOpen, setIsWizardOpen]           = useState(false);

    // ── Non-members (registered but not in team) ───────────────────────────────
    const [nonMembers, setNonMembers]     = useState<{ id: string; full_name: string; email: string }[]>([]);
    const [addingUserId, setAddingUserId] = useState<string | null>(null);

    // ── Data fetching ──────────────────────────────────────────────────────────

    const loadTeams = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await teamsApi.list();
            setTeams(data || []);
        } catch (e: any) {
            setError(e?.response?.data?.detail || 'Takımlar yüklenemedi.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadTeams(); }, [loadTeams]);

    const loadMembers = useCallback(async (team: Team) => {
        setMembersLoading(true);
        try {
            const [membersData, workloadData, nonMembersData] = await Promise.all([
                teamsApi.getMembers(team.id),
                profilesApi.workload(team.id).catch(() => ({ members: [] })),
                teamsApi.getNonMembers(team.id).catch(() => []),
            ]);
            setMembers(membersData || []);
            setWorkload((workloadData as any)?.members || []);
            setNonMembers(nonMembersData || []);
        } finally {
            setMembersLoading(false);
        }
    }, []);

    const handleSelectTeam = useCallback((team: Team) => {
        setSelectedTeam(team);
        setSearchTerm('');
        setFilterRole('All');
        loadMembers(team);
    }, [loadMembers]);

    // ── Actions ────────────────────────────────────────────────────────────────

    const handleWizardCreated = async (_created: Team) => {
        setIsWizardOpen(false);
        await loadTeams();
        handleSelectTeam(created);
    };

    const handleAddMember = async (email: string, role: string) => {
        if (!selectedTeam) throw new Error('Aktif takım bulunamadı.');
        await teamsApi.addMember(selectedTeam.id, { email, role });
        await loadMembers(selectedTeam);
        await loadTeams();
    };

    const handleQuickAdd = async (user: { id: string; full_name: string; email: string }) => {
        if (!selectedTeam) return;
        setAddingUserId(user.id);
        try {
            await teamsApi.addMember(selectedTeam.id, { email: user.email, role: 'member' });
            await loadMembers(selectedTeam);
            await loadTeams();
        } catch {
            // ignore
        } finally {
            setAddingUserId(null);
        }
    };

    // ── Derived data ───────────────────────────────────────────────────────────

    const enriched = members.map((m) => {
        const wl = workload.find((w) => w.user_id === m.user_id) ?? {} as Partial<WorkloadEntry>;
        const wlStatus = WORKLOAD_STATUS_MAP[wl.workload_status || 'idle'];
        return {
            ...m,
            activeTasks:       wl.active_tasks        ?? 0,
            completedThisWeek: wl.completed_this_week ?? 0,
            overdueTasks:      wl.overdue_tasks        ?? 0,
            workloadPct:   wlStatus.pct,
            workloadColor: wlStatus.color,
            workloadLabel: wlStatus.label,
        };
    });

    const filtered = enriched.filter((m) => {
        const matchSearch =
            (m.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (m.email     || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchRole = filterRole === 'All' || m.role === filterRole;
        return matchSearch && matchRole;
    });

    const totalTasks     = enriched.reduce((acc, m) => acc + m.activeTasks, 0);
    const avgWorkload    = enriched.length ? Math.round(enriched.reduce((a, m) => a + m.workloadPct, 0) / enriched.length) : 0;
    const overloadedCount = enriched.filter((m) => m.workloadPct >= 90).length;

    // ── Render: loading / error ────────────────────────────────────────────────

    if (loading) return (
        <div className="h-full flex items-center justify-center">
            <Loader2 size={32} className="animate-spin text-blue-500" />
        </div>
    );

    if (error) return (
        <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-500">
            <AlertTriangle size={40} className="text-amber-400" />
            <p className="text-sm font-medium">{error}</p>
            <button onClick={loadTeams} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                <RefreshCw size={14} /> Tekrar Dene
            </button>
        </div>
    );

    // ── Render: workspace detail (members view) ────────────────────────────────

    if (selectedTeam) return (
        <div className="h-full flex flex-col pt-0 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Header */}
            <div className="flex justify-between items-center mb-6 px-1">
                <div className="flex items-center gap-3">
                    <button onClick={() => { setSelectedTeam(null); setMembers([]); setWorkload([]); }} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors">
                        <ArrowLeft size={18} />
                    </button>
                    <div className={`w-10 h-10 rounded-xl ${workspaceColor(selectedTeam.name)} flex items-center justify-center text-white shadow-sm`}>
                        <Folder size={18} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900">{selectedTeam.name}</h1>
                        <p className="text-xs text-slate-400">{selectedTeam.description || timeAgo(selectedTeam.created_at)}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => loadMembers(selectedTeam)} className="flex items-center gap-2 px-3 py-2 bg-secondary/50 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-100 transition-colors">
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
                    {membersLoading ? (
                        <div className="flex items-center justify-center py-16">
                            <Loader2 size={24} className="animate-spin text-blue-400" />
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-secondary/50 sticky top-0 z-10 shadow-[0_1px_0_rgba(0,0,0,0.05)]">
                                <tr>
                                    <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[30%]">Çalışan</th>
                                    <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Rol</th>
                                    <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">İş Yükü</th>
                                    <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center">Aktif</th>
                                    <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center">Bu Hafta ✓</th>
                                    <th className="py-3 px-6 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right">Gecikme</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100">
                                {filtered.map((m) => {
                                    const { initials, color } = getInitials(m.full_name || m.email || '?');
                                    const roleInfo = ROLE_LABELS[m.role] || ROLE_LABELS.member;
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
                                    );
                                })}
                                {filtered.length === 0 && !membersLoading && (
                                    <tr><td colSpan={6} className="py-12 text-center"><Users size={28} className="mx-auto text-slate-200 mb-3" /><p className="text-sm text-slate-400">Üye bulunamadı.</p></td></tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Registered but not yet in team */}
            {nonMembers.length > 0 && (
                <div className="mt-6 bg-amber-50 border border-amber-200 rounded-2xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        <p className="text-[13px] font-semibold text-amber-800">
                            {nonMembers.length} kişi sisteme kayıtlı ama bu takımda değil
                        </p>
                    </div>
                    <div className="space-y-2">
                        {nonMembers.map(u => {
                            const { initials, color } = getInitials(u.full_name);
                            return (
                                <div key={u.id} className="flex items-center justify-between bg-white border border-amber-100 rounded-xl px-3 py-2.5">
                                    <div className="flex items-center gap-2.5">
                                        <div className={`w-8 h-8 rounded-full ${color} flex items-center justify-center text-white text-[11px] font-bold shrink-0`}>
                                            {initials}
                                        </div>
                                        <div>
                                            <p className="text-[13px] font-semibold text-slate-900">{u.full_name}</p>
                                            <p className="text-[11px] text-slate-400">{u.email}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleQuickAdd(u)}
                                        disabled={addingUserId === u.id}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-[12px] font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                                    >
                                        {addingUserId === u.id
                                            ? <Loader2 size={12} className="animate-spin" />
                                            : <UserPlus size={12} />
                                        }
                                        Takıma Ekle
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <NewMemberModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onAdd={handleAddMember} />
        </div>
    );

    // ── Render: workspace grid ─────────────────────────────────────────────────

    return (
        <div className="h-full flex flex-col pt-0 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex justify-between items-center mb-6 px-1">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Çalışma Alanları</h1>
                    <p className="text-sm text-slate-500 mt-1">Takımlarını yönet ve performansı takip et</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={loadTeams} className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 transition-colors">
                        <RefreshCw size={15} />
                    </button>
                    <button onClick={() => setIsWizardOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm ring-1 ring-blue-500/30">
                        <Plus size={16} /> Yeni Takım
                    </button>
                </div>
            </div>

            {/* Workspace grid or empty state */}
            {teams.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 text-slate-400">
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 flex items-center justify-center">
                        <Folder size={36} className="text-slate-300" />
                    </div>
                    <p className="text-sm font-medium">Henüz takım yok</p>
                    <button onClick={() => setIsWizardOpen(true)} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                        <Plus size={15} /> İlk Takımı Oluştur
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 px-1 overflow-y-auto">
                    {teams.map((team) => {
                        const color = workspaceColor(team.name);
                        return (
                            <div
                                key={team.id}
                                onClick={() => handleSelectTeam(team)}
                                className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group relative flex flex-col gap-4"
                            >
                                {/* Card header */}
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform`}>
                                            <Folder size={22} />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-bold text-slate-800 leading-tight">{team.name}</h3>
                                            <p className="text-xs text-slate-400 mt-0.5">{timeAgo(team.created_at)}</p>
                                        </div>
                                    </div>
                                </div>

                                {team.description && (
                                    <p className="text-sm text-slate-500 leading-relaxed line-clamp-2">{team.description}</p>
                                )}

                                {/* Stats row */}
                                <div className="flex items-center gap-4 pt-2 border-t border-slate-100">
                                    <div className="flex items-center gap-1.5 text-slate-500">
                                        <Users size={14} />
                                        <span className="text-xs font-semibold">{team.member_count} üye</span>
                                    </div>
                                    {team.industry && (
                                        <span className="text-xs text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-100">{team.industry}</span>
                                    )}
                                    <div className="ml-auto">
                                        <span className="text-xs font-semibold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                            Görüntüle →
                                        </span>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {/* Add new workspace card */}
                    <button
                        onClick={() => setIsWizardOpen(true)}
                        className="rounded-2xl border-2 border-dashed border-slate-200 p-6 hover:border-blue-300 hover:bg-blue-50/30 transition-all flex flex-col items-center justify-center gap-3 text-slate-400 hover:text-blue-500 cursor-pointer min-h-[160px]"
                    >
                        <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center group-hover:bg-blue-100">
                            <Plus size={22} />
                        </div>
                        <p className="text-sm font-semibold">Yeni Takım Ekle</p>
                    </button>
                </div>
            )}

            {isWizardOpen && (
                <CreateTeamWizard
                    onClose={() => setIsWizardOpen(false)}
                    onCreated={handleWizardCreated}
                />
            )}
        </div>
    );
}
