'use client'
import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
    Folder, Plus, Users, RefreshCw, Loader2, Crown, ShieldCheck,
    AlertTriangle, X, ArrowRight, Calendar, Briefcase, User,
} from 'lucide-react'
import { teamsApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import CreateTeamWizard from '@/components/shared/CreateTeamWizard'

const WORKSPACE_COLORS = [
    'bg-blue-500', 'bg-violet-500', 'bg-emerald-500',
    'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500',
]

function workspaceColor(name: string) {
    return WORKSPACE_COLORS[(name.charCodeAt(0) || 0) % WORKSPACE_COLORS.length]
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
    admin: { label: 'Yönetici', color: 'text-blue-600 bg-blue-50 border-blue-200', darkColor: 'dark:text-blue-400 dark:bg-blue-900/20 dark:border-blue-800', icon: <ShieldCheck size={12} /> },
    member: { label: 'Üye', color: 'text-slate-600 bg-slate-50 border-slate-200', darkColor: 'dark:text-slate-400 dark:bg-slate-800 dark:border-slate-700', icon: <User size={12} /> },
}

function getUserRole(team: any, userId: string | undefined): string {
    if (!userId) return 'member'
    if (team.owner_id === userId) return 'owner'
    const member = team.members?.find((m: any) => m.user_id === userId)
    return member?.role || 'member'
}

export default function WorkspacesPage() {
    const router = useRouter()
    const { user } = useAuthStore()
    const [teams, setTeams] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [isWizardOpen, setIsWizardOpen] = useState(false)
    const [selectedTeam, setSelectedTeam] = useState<any>(null)

    const loadTeams = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const data = await teamsApi.list()
            setTeams(data || [])
        } catch (e: any) {
            setError(e?.response?.data?.detail || 'Workspace\'ler yüklenemedi.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { loadTeams() }, [loadTeams])

    const handleWizardCreated = async (created: any) => {
        setIsWizardOpen(false)
        await loadTeams()
    }

    const handleEnterWorkspace = (team: any) => {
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
            <button onClick={loadTeams} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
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
                    <button onClick={() => setIsWizardOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm ring-1 ring-blue-500/30">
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
                    <button onClick={() => setIsWizardOpen(true)} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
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

                const WorkspaceCard = ({ team }: { team: any }) => {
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

            {/* Workspace Detail Popup */}
            {selectedTeam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setSelectedTeam(null)}>
                    <div
                        className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Popup header */}
                        <div className="p-6 pb-0">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-4">
                                    <div className={`w-16 h-16 rounded-xl ${workspaceColor(selectedTeam.name)} flex items-center justify-center text-white shadow-sm`}>
                                        <span className="text-2xl font-bold">{selectedTeam.name.substring(0, 2).toUpperCase()}</span>
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{selectedTeam.name}</h2>
                                        {selectedTeam.description && (
                                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{selectedTeam.description}</p>
                                        )}
                                    </div>
                                </div>
                                <button onClick={() => setSelectedTeam(null)} className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors">
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        {/* Popup body */}
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                        <Users size={14} />
                                        <span className="text-xs font-medium">Üye Sayısı</span>
                                    </div>
                                    <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{selectedTeam.member_count}</p>
                                </div>
                                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                        <Briefcase size={14} />
                                        <span className="text-xs font-medium">Sektör</span>
                                    </div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{selectedTeam.industry || 'Belirtilmedi'}</p>
                                </div>
                                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                        <Calendar size={14} />
                                        <span className="text-xs font-medium">Oluşturulma</span>
                                    </div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{timeAgo(selectedTeam.created_at)}</p>
                                </div>
                                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 mb-1">
                                        {(() => {
                                            const role = getUserRole(selectedTeam, user?.id)
                                            const ri = ROLE_LABELS[role] || ROLE_LABELS.member
                                            return <>{ri.icon}<span className="text-xs font-medium">Rolünüz</span></>
                                        })()}
                                    </div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                        {(ROLE_LABELS[getUserRole(selectedTeam, user?.id)] || ROLE_LABELS.member).label}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Popup footer */}
                        <div className="px-6 pb-6">
                            <button
                                onClick={() => handleEnterWorkspace(selectedTeam)}
                                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors shadow-sm"
                            >
                                Workspace'e Gir <ArrowRight size={16} />
                            </button>
                        </div>
                    </div>
                </div>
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
