'use client'
import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
    Folder, Plus, Users, RefreshCw, Loader2, Crown, ShieldCheck,
    AlertTriangle, X, ArrowRight, Calendar, Briefcase, User,
    Settings, UserPlus, Trash2, Save, ChevronRight,
} from 'lucide-react'
import { teamsApi, TeamDetail, TeamMember } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import CreateTeamWizard from '@/components/shared/CreateTeamWizard'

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

function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const days = Math.floor(diff / 86400000)
    if (days === 0) return 'Bugün oluşturuldu'
    if (days === 1) return 'Dün oluşturuldu'
    if (days < 7) return `${days} gün önce`
    if (days < 30) return `${Math.floor(days / 7)} hafta önce`
    return `${Math.floor(days / 30)} ay önce`
}

const ROLE_LABELS: Record<string, { label: string; color: string; darkColor: string; icon: React.ReactNode }> = {
    owner: { label: 'Sahip', color: 'text-amber-600 bg-amber-50 border-amber-200', darkColor: 'dark:text-amber-400 dark:bg-amber-900/20 dark:border-amber-800', icon: <Crown size={12} /> },
    admin: { label: 'Yönetici', color: 'text-violet-600 bg-violet-50 border-violet-200', darkColor: 'dark:text-violet-400 dark:bg-violet-900/20 dark:border-violet-800', icon: <ShieldCheck size={12} /> },
    member: { label: 'Üye', color: 'text-slate-600 bg-slate-50 border-slate-200', darkColor: 'dark:text-slate-400 dark:bg-slate-800 dark:border-slate-700', icon: <User size={12} /> },
}

function getUserRole(team: TeamDetail, userId: string | undefined): string {
    if (!userId) return 'member'
    if (team.owner_id === userId) return 'owner'
    const member = team.members?.find((m: TeamMember) => m.user_id === userId)
    return member?.role || 'member'
}

// ─────────────────────────────────────────────────────────────────────────────
// Workspace Settings Panel — shown before entering a workspace
// ─────────────────────────────────────────────────────────────────────────────

type SettingsTab = 'overview' | 'members' | 'settings'

function WorkspaceSettingsPanel({
    team,
    userId,
    onClose,
    onEnter,
    onUpdated,
}: {
    team: TeamDetail
    userId: string | undefined
    onClose: () => void
    onEnter: () => void
    onUpdated: (updated: TeamDetail) => void
}) {
    const role = getUserRole(team, userId)
    const isAdmin = role === 'owner' || role === 'admin'
    const color = workspaceColor(team.name)
    const roleInfo = ROLE_LABELS[role] || ROLE_LABELS.member

    const [tab, setTab] = useState<SettingsTab>('overview')
    const [members, setMembers] = useState<TeamMember[]>(team.members || [])
    const [membersLoading, setMembersLoading] = useState(false)
    const [inviteEmail, setInviteEmail] = useState('')
    const [inviting, setInviting] = useState(false)
    const [inviteError, setInviteError] = useState('')

    // Settings form
    const [settingsForm, setSettingsForm] = useState({
        name: team.name || '',
        description: team.description || '',
        industry: team.industry || '',
    })
    const [saving, setSaving] = useState(false)
    const [saveMsg, setSaveMsg] = useState('')

    const loadMembers = useCallback(async () => {
        setMembersLoading(true)
        try {
            const data = await teamsApi.getMembers(team.id)
            setMembers(data || [])
        } catch { }
        finally { setMembersLoading(false) }
    }, [team.id])

    useEffect(() => {
        if (tab === 'members') loadMembers()
    }, [tab, loadMembers])

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault()
        setInviteError('')
        setInviting(true)
        try {
            await teamsApi.addMember(team.id, { email: inviteEmail, role: 'member' })
            setInviteEmail('')
            await loadMembers()
        } catch (err: unknown) {
            const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
            setInviteError(detail || 'Davet gönderilemedi.')
        } finally {
            setInviting(false)
        }
    }

    const handleRemoveMember = async (memberId: string) => {
        if (!confirm('Bu üyeyi çıkarmak istediğine emin misin?')) return
        try {
            await teamsApi.removeMember(team.id, memberId)
            setMembers(prev => prev.filter((m) => m.user_id !== memberId))
        } catch { }
    }

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault()
        setSaving(true)
        setSaveMsg('')
        try {
            const updated = await teamsApi.update(team.id, settingsForm)
            const normalized: TeamDetail = {
                ...team,
                ...updated,
                member_count: team.member_count ?? team.members?.length ?? 0,
                members: team.members || [],
            }
            onUpdated(normalized)
            setSaveMsg('Kaydedildi!')
            setTimeout(() => setSaveMsg(''), 2000)
        } catch {
            setSaveMsg('Kayıt başarısız.')
        } finally {
            setSaving(false)
        }
    }

    const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
        { id: 'overview', label: 'Genel', icon: <Briefcase size={14} /> },
        { id: 'members', label: 'Üyeler', icon: <Users size={14} /> },
        ...(isAdmin ? [{ id: 'settings' as SettingsTab, label: 'Ayarlar', icon: <Settings size={14} /> }] : []),
    ]

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
            <div
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className={`${color} rounded-t-2xl p-6 text-white relative`}>
                    <button
                        onClick={onClose}
                        className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                    >
                        <X size={16} />
                    </button>
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center text-white font-bold text-2xl shadow-inner">
                            {team.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                            <h2 className="text-xl font-bold leading-tight">{team.name}</h2>
                            {team.description && (
                                <p className="text-sm text-white/75 mt-0.5 line-clamp-1">{team.description}</p>
                            )}
                            <span className={`inline-flex items-center gap-1 mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/25`}>
                                {roleInfo.icon} {roleInfo.label}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-200 dark:border-slate-700 px-6 bg-slate-50 dark:bg-slate-800/50">
                    {tabs.map(t => (
                        <button
                            key={t.id}
                            onClick={() => setTab(t.id)}
                            className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px ${
                                tab === t.id
                                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                        >
                            {t.icon} {t.label}
                        </button>
                    ))}
                </div>

                {/* Tab content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {/* Overview tab */}
                    {tab === 'overview' && (
                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-1">Açıklama</p>
                                <p className="text-sm text-slate-700 dark:text-slate-300">{team.description || 'Açıklama yok'}</p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                    <Users size={13} />
                                    <span className="text-xs font-semibold uppercase tracking-wide">Üye Sayısı</span>
                                </div>
                                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{team.member_count}</p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                    <Briefcase size={13} />
                                    <span className="text-xs font-semibold uppercase tracking-wide">Sektör</span>
                                </div>
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{team.industry || 'Belirtilmedi'}</p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                    <Calendar size={13} />
                                    <span className="text-xs font-semibold uppercase tracking-wide">Oluşturulma</span>
                                </div>
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{timeAgo(team.created_at)}</p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                    <User size={13} />
                                    <span className="text-xs font-semibold uppercase tracking-wide">Rolünüz</span>
                                </div>
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{roleInfo.label}</p>
                            </div>
                        </div>
                    )}

                    {/* Members tab */}
                    {tab === 'members' && (
                        <div className="space-y-4">
                            {isAdmin && (
                                <form onSubmit={handleInvite} className="flex gap-2">
                                    <input
                                        type="email"
                                        value={inviteEmail}
                                        onChange={e => setInviteEmail(e.target.value)}
                                        placeholder="E-posta ile davet et..."
                                        required
                                        className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <button
                                        type="submit"
                                        disabled={inviting}
                                        className="flex items-center gap-1.5 px-3 py-2 bg-violet-600 text-white text-sm font-medium rounded-lg hover:bg-violet-700 disabled:opacity-60 transition-colors"
                                    >
                                        {inviting ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                                        Davet Et
                                    </button>
                                </form>
                            )}
                            {inviteError && <p className="text-xs text-red-500">{inviteError}</p>}

                            {membersLoading ? (
                                <div className="flex justify-center py-8">
                                    <Loader2 size={20} className="animate-spin text-blue-400" />
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {members.map((m) => {
                                        const mRole = m.role || 'member'
                                        const mRoleInfo = ROLE_LABELS[mRole] || ROLE_LABELS.member
                                        const isMe = m.user_id === userId
                                        const isOwner = mRole === 'owner'
                                        return (
                                            <div key={m.user_id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700">
                                                <div className={`w-9 h-9 rounded-full ${color} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                                                    {(m.full_name || m.email || m.user_id).substring(0, 2).toUpperCase()}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                                                        {m.full_name || m.email || m.user_id}
                                                        {isMe && <span className="ml-1.5 text-[10px] text-slate-400">(Sen)</span>}
                                                    </p>
                                                    {m.email && m.full_name && (
                                                        <p className="text-xs text-slate-400 truncate">{m.email}</p>
                                                    )}
                                                </div>
                                                <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${mRoleInfo.color}`}>
                                                    {mRoleInfo.icon} {mRoleInfo.label}
                                                </span>
                                                {isAdmin && !isMe && !isOwner && (
                                                    <button
                                                        onClick={() => handleRemoveMember(m.user_id)}
                                                        className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="Üyeyi çıkar"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Settings tab */}
                    {tab === 'settings' && isAdmin && (
                        <form onSubmit={handleSaveSettings} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">
                                    Workspace Adı
                                </label>
                                <input
                                    type="text"
                                    value={settingsForm.name}
                                    onChange={e => setSettingsForm(f => ({ ...f, name: e.target.value }))}
                                    required
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">
                                    Açıklama
                                </label>
                                <textarea
                                    value={settingsForm.description}
                                    onChange={e => setSettingsForm(f => ({ ...f, description: e.target.value }))}
                                    rows={3}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">
                                    Sektör
                                </label>
                                <input
                                    type="text"
                                    value={settingsForm.industry}
                                    onChange={e => setSettingsForm(f => ({ ...f, industry: e.target.value }))}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div className="flex items-center gap-3 pt-2">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 text-white text-sm font-medium rounded-lg hover:bg-violet-700 disabled:opacity-60 transition-colors"
                                >
                                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                    Kaydet
                                </button>
                                {saveMsg && (
                                    <span className={`text-sm font-medium ${saveMsg === 'Kaydedildi!' ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {saveMsg}
                                    </span>
                                )}
                            </div>
                        </form>
                    )}
                </div>

                {/* Footer: Enter button */}
                <div className="p-6 pt-0 border-t border-slate-100 dark:border-slate-700">
                    <button
                        onClick={onEnter}
                        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm group"
                    >
                        Workspace'e Gir
                        <ChevronRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                    </button>
                </div>
            </div>
        </div>
    )
}

export default function WorkspacesPage() {
    const router = useRouter()
    const { user } = useAuthStore()
    const [teams, setTeams] = useState<TeamDetail[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [isWizardOpen, setIsWizardOpen] = useState(false)
    const [selectedTeam, setSelectedTeam] = useState<TeamDetail | null>(null)

    const loadTeams = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const data = await teamsApi.list()
            const normalized: TeamDetail[] = (data || []).map((team) => ({
                ...team,
                member_count: (team as TeamDetail).member_count ?? (team as TeamDetail).members?.length ?? 0,
                members: (team as TeamDetail).members ?? [],
            }))
            setTeams(normalized)
        } catch (e: any) {
            setError(e?.response?.data?.detail || 'Workspace\'ler yüklenemedi.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { loadTeams() }, [loadTeams])

    const handleWizardCreated = async (_created: unknown) => {
        setIsWizardOpen(false)
        await loadTeams()
    }

    const handleEnterWorkspace = (team: TeamDetail) => {
        setSelectedTeam(null)
        router.push(`/w/${team.id}/dashboard`)
    }

    if (loading) return (
        <div className="h-full flex items-center justify-center">
            <Loader2 size={32} className="animate-spin text-blue-500" />
        </div>
    )

    if (error) return (
        <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-500 dark:text-slate-400">
            <AlertTriangle size={40} className="text-amber-400" />
            <p className="text-sm font-medium">{error}</p>
            <button onClick={loadTeams} className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700">
                <RefreshCw size={14} /> Tekrar Dene
            </button>
        </div>
    )

    return (
        <div className="h-full flex flex-col pt-0 pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex justify-between items-center mb-8 px-1">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Çalışma Alanları</h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Workspace'lerini yönet ve ekibinle çalışmaya başla</p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={loadTeams} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <RefreshCw size={15} />
                    </button>
                    <button onClick={() => setIsWizardOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700 transition-colors shadow-sm ring-1 ring-blue-500/30">
                        <Plus size={16} /> Yeni Workspace
                    </button>
                </div>
            </div>

            {/* Workspace grid or empty state */}
            {teams.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 text-slate-400 dark:text-slate-500">
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        <Folder size={36} className="text-slate-300 dark:text-slate-600" />
                    </div>
                    <p className="text-sm font-medium">Henüz workspace yok</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm text-center">İlk workspace'ini oluşturarak ekibinle birlikte çalışmaya başla.</p>
                    <button onClick={() => setIsWizardOpen(true)} className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700">
                        <Plus size={15} /> İlk Workspace'i Oluştur
                    </button>
                </div>
            ) : (() => {
                const managed = teams.filter(t => {
                    const r = getUserRole(t, user?.id)
                    return r === 'owner' || r === 'admin'
                })
                const member = teams.filter(t => {
                    const r = getUserRole(t, user?.id)
                    return r === 'member'
                })

                const WorkspaceCard = ({ team }: { team: TeamDetail }) => {
                    const color = workspaceColor(team.name)
                    const role = getUserRole(team, user?.id)
                    const roleInfo = ROLE_LABELS[role] || ROLE_LABELS.member
                    return (
                        <div
                            onClick={() => setSelectedTeam(team)}
                            className="bg-white dark:bg-slate-800/80 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-blue-200 dark:hover:border-blue-700 transition-all cursor-pointer group relative flex flex-col gap-4"
                        >
                            {(role === 'owner' || role === 'admin') && (
                                <div className="absolute top-3 right-3">
                                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full border ${roleInfo.color} ${roleInfo.darkColor}`}>
                                        {roleInfo.icon} {roleInfo.label}
                                    </span>
                                </div>
                            )}
                            <div className="flex items-start gap-3">
                                <div className={`w-14 h-14 rounded-xl ${color} flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform`}>
                                    <span className="text-xl font-bold">{team.name.substring(0, 2).toUpperCase()}</span>
                                </div>
                                <div className="flex-1 min-w-0 pr-16">
                                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">{team.name}</h3>
                                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{timeAgo(team.created_at)}</p>
                                </div>
                            </div>
                            {team.description && (
                                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">{team.description}</p>
                            )}
                            <div className="flex items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                    <Users size={14} />
                                    <span className="text-xs font-semibold">{team.member_count} üye</span>
                                </div>
                                {team.industry && (
                                    <span className="text-xs text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/50 px-2 py-0.5 rounded-full border border-slate-100 dark:border-slate-700">{team.industry}</span>
                                )}
                                <div className="ml-auto">
                                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity">Detaylar →</span>
                                </div>
                            </div>
                        </div>
                    )
                }

                return (
                    <div className="space-y-8 overflow-y-auto pb-4">
                        {/* Yönettiğim workspaceler */}
                        {managed.length > 0 && (
                            <section>
                                <div className="flex items-center gap-2 mb-4 px-1">
                                    <Crown size={15} className="text-amber-500" />
                                    <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Yönettiğim Workspace'ler</h2>
                                    <span className="text-xs text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">{managed.length}</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 px-1">
                                    {managed.map(t => <WorkspaceCard key={t.id} team={t} />)}
                                    <button
                                        onClick={() => setIsWizardOpen(true)}
                                        className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 p-6 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all flex flex-col items-center justify-center gap-3 text-slate-400 dark:text-slate-500 hover:text-blue-500 dark:hover:text-blue-400 cursor-pointer min-h-[180px]"
                                    >
                                        <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                            <Plus size={24} />
                                        </div>
                                        <p className="text-sm font-semibold">Yeni Workspace Ekle</p>
                                    </button>
                                </div>
                            </section>
                        )}

                        {/* Üye olduğum workspaceler */}
                        {member.length > 0 && (
                            <section>
                                <div className="flex items-center gap-2 mb-4 px-1">
                                    <User size={15} className="text-slate-500 dark:text-slate-400" />
                                    <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Üye Olduğum Workspace'ler</h2>
                                    <span className="text-xs text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">{member.length}</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 px-1">
                                    {member.map(t => <WorkspaceCard key={t.id} team={t} />)}
                                </div>
                            </section>
                        )}

                        {/* Eğer sadece üye varsa ve yönetilen yoksa, yeni ekle butonu */}
                        {managed.length === 0 && (
                            <section>
                                <div className="flex items-center gap-2 mb-4 px-1">
                                    <Crown size={15} className="text-amber-500" />
                                    <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Yönettiğim Workspace'ler</h2>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 px-1">
                                    <button
                                        onClick={() => setIsWizardOpen(true)}
                                        className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 p-6 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all flex flex-col items-center justify-center gap-3 text-slate-400 dark:text-slate-500 hover:text-blue-500 dark:hover:text-blue-400 cursor-pointer min-h-[180px]"
                                    >
                                        <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                            <Plus size={24} />
                                        </div>
                                        <p className="text-sm font-semibold">İlk Workspace'i Oluştur</p>
                                    </button>
                                </div>
                            </section>
                        )}
                    </div>
                )
            })()}

            {/* Workspace Settings Panel */}
            {selectedTeam && (
                <WorkspaceSettingsPanel
                    team={selectedTeam}
                    userId={user?.id}
                    onClose={() => setSelectedTeam(null)}
                    onEnter={() => handleEnterWorkspace(selectedTeam)}
                    onUpdated={(updated) => {
                        setTeams(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t))
                        setSelectedTeam((prev) => prev ? { ...prev, ...updated } : updated)
                    }}
                />
            )}

            {isWizardOpen && (
                <CreateTeamWizard
                    onClose={() => setIsWizardOpen(false)}
                    onCreated={handleWizardCreated}
                />
            )}
        </div>
    )
}
