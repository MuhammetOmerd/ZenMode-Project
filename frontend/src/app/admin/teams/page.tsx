'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAdminStore } from '@/stores/admin-store'
import { adminApi, type AdminTeamListItem } from '@/lib/api'

export default function AdminTeamsPage() {
    const router = useRouter()
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()
    
    const [teams, setTeams] = useState<AdminTeamListItem[]>([])
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const [size, setSize] = useState(10)
    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [loading, setLoading] = useState(true)

    // Modal state
    const [selectedTeam, setSelectedTeam] = useState<AdminTeamListItem | null>(null)
    const [modalAction, setModalAction] = useState<'freeze' | 'unfreeze' | 'delete' | 'restore' | null>(null)
    const [actionLoading, setActionLoading] = useState(false)

    const openModal = (team: AdminTeamListItem, action: 'freeze' | 'unfreeze' | 'delete' | 'restore') => {
        setSelectedTeam(team)
        setModalAction(action)
    }

    const closeModal = () => {
        setSelectedTeam(null)
        setModalAction(null)
    }

    const handleConfirmAction = async () => {
        if (!adminToken || !selectedTeam || !modalAction) return
        setActionLoading(true)
        try {
            if (modalAction === 'freeze' || modalAction === 'unfreeze') {
                await adminApi.freezeTeam(adminToken, selectedTeam.id, modalAction === 'freeze')
            } else if (modalAction === 'delete') {
                await adminApi.deleteTeam(adminToken, selectedTeam.id)
            } else if (modalAction === 'restore') {
                await adminApi.restoreTeam(adminToken, selectedTeam.id)
            }
            await fetchTeams()
        } catch (error) {
            console.error('Action failed:', error)
        } finally {
            setActionLoading(false)
            closeModal()
        }
    }

    // Debounce search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search)
            setPage(1) // reset to first page on search
        }, 500)
        return () => clearTimeout(timer)
    }, [search])

    const fetchTeams = useCallback(async () => {
        if (!adminToken) return
        setLoading(true)
        try {
            const data = await adminApi.teams(adminToken, {
                page,
                size,
                search: debouncedSearch || undefined,
                order_by: 'created_at',
                direction: 'desc'
            })
            setTeams(data.items)
            setTotal(data.total)
        } catch (err) {
            console.error('Teams fetch failed:', err)
        } finally {
            setLoading(false)
        }
    }, [adminToken, page, size, debouncedSearch])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchTeams()
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchTeams])

    const totalPages = Math.ceil(total / size) || 1

    if (!_hasHydrated || !isAdminAuthenticated) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-[#09090b]">
                <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
            </main>
        )
    }

    return (
        <main className="min-h-[calc(100vh-3.5rem)] bg-[#09090b] relative">
            {/* Background glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="mx-auto max-w-7xl px-6 py-8 relative z-10">
                {/* Page Header */}
                <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-white">Takımlar (Workspaces)</h1>
                        <p className="text-sm text-white/40 mt-1">Sistemdeki tüm çalışma alanlarını ve özet istatistiklerini görüntüleyin.</p>
                    </div>
                    
                    {/* Search */}
                    <div className="relative w-full sm:w-72">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Takım veya sahip ara..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full bg-white/[0.03] border border-white/[0.06] rounded-xl pl-9 pr-4 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-violet-500/50 transition-all"
                        />
                    </div>
                </div>

                {/* Teams Table */}
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/[0.04] bg-white/[0.01]">
                                    <th className="px-6 py-4 text-left text-[11px] font-semibold text-white/40 uppercase tracking-wider">Takım Adı</th>
                                    <th className="px-6 py-4 text-left text-[11px] font-semibold text-white/40 uppercase tracking-wider">Sahip</th>
                                    <th className="px-6 py-4 text-center text-[11px] font-semibold text-white/40 uppercase tracking-wider">Üyeler</th>
                                    <th className="px-6 py-4 text-center text-[11px] font-semibold text-white/40 uppercase tracking-wider">Durum</th>
                                    <th className="px-6 py-4 text-left text-[11px] font-semibold text-white/40 uppercase tracking-wider">Oluşturulma</th>
                                    <th className="px-6 py-4 text-right text-[11px] font-semibold text-white/40 uppercase tracking-wider">İşlem</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.03]">
                                {loading && teams.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-12 text-center">
                                            <div className="inline-block w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                                        </td>
                                    </tr>
                                ) : teams.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-12 text-center text-sm text-white/30">
                                            Aramanıza uygun takım bulunamadı.
                                        </td>
                                    </tr>
                                ) : (
                                    teams.map((team) => (
                                        <tr key={team.id} className={`hover:bg-white/[0.02] transition-colors group ${team.status === 'deleted' ? 'opacity-50 grayscale' : ''}`}>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-semibold border ${
                                                        team.status === 'deleted' 
                                                            ? 'bg-red-500/10 border-red-500/20 text-red-400' 
                                                            : 'bg-gradient-to-br from-violet-500/20 to-purple-500/20 border-white/[0.08] text-violet-300'
                                                    }`}>
                                                        {team.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className={`text-sm font-medium transition-colors ${team.status === 'deleted' ? 'text-red-400/80 line-through' : 'text-white/90 group-hover:text-violet-300'}`}>
                                                            {team.name}
                                                        </div>
                                                        <div className="text-xs text-white/30 mt-0.5">ID: {team.id.split('-')[0]}...</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm text-white/80">{team.owner.full_name}</div>
                                                <div className="text-xs text-white/40 mt-0.5">{team.owner.email}</div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-semibold">
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                                                    </svg>
                                                    {team.member_count}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold">
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
                                                    </svg>
                                                    {team.task_count}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {team.status === 'active' && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                        Aktif
                                                    </span>
                                                )}
                                                {team.status === 'frozen' && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                                        Dondurulmuş
                                                    </span>
                                                )}
                                                {team.status === 'deleted' && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                                                        Silinmiş
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-xs text-white/40">
                                                {new Date(team.created_at).toLocaleDateString('tr-TR')}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    {team.status !== 'deleted' && (
                                                        <>
                                                            <button 
                                                                onClick={() => openModal(team, team.status === 'frozen' ? 'unfreeze' : 'freeze')}
                                                                className={`p-1.5 rounded-lg border transition-all ${team.status === 'frozen' ? 'border-amber-500/20 text-amber-400 hover:bg-amber-500/10' : 'border-white/[0.06] text-white/40 hover:text-white hover:bg-white/[0.06]'}`}
                                                                title={team.status === 'frozen' ? 'Buzu Çöz' : 'Dondur'}
                                                            >
                                                                {team.status === 'frozen' ? (
                                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
                                                                    </svg>
                                                                ) : (
                                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.412 15.655L9.75 21.75l3.745-4.012M9.257 13.5H3.75l2.659-2.849m2.048-2.194L14.25 2.25 12 8.25m0 0H18m-2.25 5.25h4.5" />
                                                                    </svg>
                                                                )}
                                                            </button>
                                                            <button 
                                                                onClick={() => openModal(team, 'delete')}
                                                                className="p-1.5 rounded-lg border border-red-500/20 text-red-500/60 hover:text-red-400 hover:bg-red-500/10 transition-all"
                                                                title="Takımı Sil"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                                </svg>
                                                            </button>
                                                        </>
                                                    )}
                                                    
                                                    {team.status === 'deleted' && (
                                                        <button 
                                                            onClick={() => openModal(team, 'restore')}
                                                            className="p-1.5 rounded-lg border border-emerald-500/20 text-emerald-500/60 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all"
                                                            title="Takımı Kurtar"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                                                            </svg>
                                                        </button>
                                                    )}

                                                    <Link
                                                        href={`/admin/teams/${team.id}`}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.03] hover:bg-white/[0.08] text-white/70 transition-colors ml-1"
                                                    >
                                                        Detaylar
                                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                                        </svg>
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    
                    {/* Pagination */}
                    {total > 0 && (
                        <div className="px-6 py-4 border-t border-white/[0.04] bg-white/[0.01] flex items-center justify-between">
                            <div className="text-xs text-white/40">
                                Toplam <span className="font-semibold text-white/70">{total}</span> takımdan <span className="font-semibold text-white/70">{(page - 1) * size + 1}</span> - <span className="font-semibold text-white/70">{Math.min(page * size, total)}</span> arası gösteriliyor.
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={page === 1}
                                    className="p-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] text-white/60 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-all"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                                    </svg>
                                </button>
                                <span className="text-xs font-medium text-white/60 px-2">{page} / {totalPages}</span>
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages}
                                    className="p-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] text-white/60 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-all"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Action Modal */}
            {selectedTeam && modalAction && (
                <div className="fixed inset-0 z-50 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} />
                    <div className="relative w-full max-w-md bg-[#121214] border border-white/[0.08] rounded-2xl p-6 shadow-2xl overflow-hidden">
                        {/* Glow effect matching action type */}
                        <div className={`absolute -top-24 -right-24 w-48 h-48 rounded-full blur-[64px] pointer-events-none ${
                            modalAction === 'delete' ? 'bg-red-500/20' :
                            modalAction === 'restore' ? 'bg-emerald-500/20' :
                            'bg-amber-500/20'
                        }`} />

                        <div className="relative z-10">
                            <h3 className="text-xl font-bold text-white mb-2">
                                {modalAction === 'delete' ? 'Takımı Sil' :
                                 modalAction === 'restore' ? 'Takımı Kurtar' :
                                 modalAction === 'freeze' ? 'Takımı Dondur' : 'Takımın Buzunu Çöz'}
                            </h3>
                            <p className="text-sm text-white/60 mb-6 leading-relaxed">
                                <strong className="text-white/90">{selectedTeam.name}</strong> adlı takımı{' '}
                                {modalAction === 'delete' ? 'silmek üzeresiniz. Bu işlem takımı arayüzden ve kullanıcılardan tamamen gizleyecektir.' :
                                 modalAction === 'restore' ? 'kurtarmak üzeresiniz. Takım yeniden erişilebilir hale gelecektir.' :
                                 modalAction === 'freeze' ? 'dondurmak üzeresiniz. Kullanıcılar takımı görebilecek ancak sadece salt-okunur (read-only) erişime sahip olacaktır. Hiçbir veriyi değiştiremezler.' : 'çözmek üzeresiniz. Kullanıcılar tekrar işlem yapabilecektir.'}
                                 Emin misiniz?
                            </p>

                            <div className="flex justify-end gap-3">
                                <button
                                    onClick={closeModal}
                                    disabled={actionLoading}
                                    className="px-4 py-2 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                                >
                                    İptal
                                </button>
                                <button
                                    onClick={handleConfirmAction}
                                    disabled={actionLoading}
                                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 ${
                                        modalAction === 'delete' ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20' :
                                        modalAction === 'restore' ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20' :
                                        'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/20'
                                    } disabled:opacity-50`}
                                >
                                    {actionLoading && (
                                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                        </svg>
                                    )}
                                    Onayla ve {modalAction === 'delete' ? 'Sil' : modalAction === 'restore' ? 'Kurtar' : modalAction === 'freeze' ? 'Dondur' : 'Çöz'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}
