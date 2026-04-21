'use client'

import { useState, useEffect, useCallback, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAdminStore } from '@/stores/admin-store'
import { adminApi, type AdminTeamDetailResponse } from '@/lib/api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

export default function AdminTeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = use(params)
    const router = useRouter()
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()
    
    const [team, setTeam] = useState<AdminTeamDetailResponse | null>(null)
    const [loading, setLoading] = useState(true)
    const [togglingStatus, setTogglingStatus] = useState(false)

    const handleToggleStatus = async () => {
        if (!adminToken || !team) return
        setTogglingStatus(true)
        try {
            const result = await adminApi.updateTeamStatus(adminToken, team.id, !team.is_active)
            setTeam({ ...team, is_active: result.is_active })
        } catch (error) {
            console.error('Failed to toggle status', error)
            alert('Durum güncellenirken bir hata oluştu.')
        } finally {
            setTogglingStatus(false)
        }
    }

    const fetchTeam = useCallback(async () => {
        if (!adminToken) return
        try {
            const data = await adminApi.teamDetail(adminToken, teamId)
            setTeam(data)
        } catch (err) {
            console.error('Team detail fetch failed:', err)
            router.push('/admin/teams')
        } finally {
            setLoading(false)
        }
    }, [adminToken, teamId, router])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchTeam()
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchTeam])

    if (!_hasHydrated || !isAdminAuthenticated) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-[#09090b]">
                <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
            </main>
        )
    }

    if (loading) {
        return (
            <main className="min-h-[calc(100vh-3.5rem)] bg-[#09090b] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
            </main>
        )
    }

    if (!team) return null

    return (
        <main className="min-h-[calc(100vh-3.5rem)] bg-[#09090b] relative pb-12">
            {/* Background glow */}
            <div className="absolute top-0 right-1/4 w-[500px] h-[300px] bg-violet-600/5 rounded-full blur-[100px] pointer-events-none" />

            <div className="mx-auto max-w-5xl px-6 py-8 relative z-10">
                {/* Back Link */}
                <div className="mb-6">
                    <Link href="/admin/teams" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                        </svg>
                        Takımlara Dön
                    </Link>
                </div>

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-10 pb-8 border-b border-white/[0.06]">
                    <div className="flex items-center gap-5">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-white/[0.08] flex items-center justify-center text-3xl font-bold text-violet-300">
                            {team.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <div className="flex items-center gap-3">
                                <h1 className="text-2xl font-bold text-white tracking-tight">{team.name}</h1>
                                {team.is_active ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                        Aktif
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                                        Askıya Alınmış
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-white/50">
                                <span className="flex items-center gap-1.5">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                                    </svg>
                                    Kurucu: {team.owner.full_name}
                                </span>
                                <span>•</span>
                                <span>Oluşturulma: {new Date(team.created_at).toLocaleDateString('tr-TR')}</span>
                            </div>
                        </div>
                    </div>
                    
                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            onClick={handleToggleStatus}
                            disabled={togglingStatus}
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all focus:outline-none disabled:opacity-50 ${
                                team.is_active
                                    ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20'
                                    : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20'
                            }`}
                        >
                            {togglingStatus ? (
                                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : team.is_active ? (
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                </svg>
                            ) : (
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            )}
                            {team.is_active ? 'Yetkiyi Dondur' : 'Aktivasyonu Aç'}
                        </button>
                    </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
                        <div className="text-xs font-medium text-white/40 mb-1">Toplam Üye</div>
                        <div className="text-2xl font-bold text-white text-blue-400">{team.member_count}</div>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
                        <div className="text-xs font-medium text-white/40 mb-1">Toplam Görev</div>
                        <div className="text-2xl font-bold text-white text-emerald-400">{team.task_count}</div>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
                        <div className="text-xs font-medium text-white/40 mb-1">Son 30 Gün Aktivite</div>
                        <div className="text-2xl font-bold text-white text-amber-400">{team.recent_activity_count}</div>
                    </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-10">
                    {/* Columns Stats */}
                    <div className="xl:col-span-1 border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl rounded-2xl p-6 h-fit">
                        <h2 className="text-lg font-semibold text-white mb-4">Kanban Dağılımı</h2>
                        {team.columns_stats.length === 0 ? (
                            <div className="text-sm text-white/30 text-center py-6">Kolon bulunmuyor.</div>
                        ) : (
                            <div className="space-y-4">
                                {team.columns_stats.map((col) => {
                                    const percentage = team.task_count > 0 ? (col.task_count / team.task_count) * 100 : 0;
                                    return (
                                        <div key={col.id}>
                                            <div className="flex items-center justify-between text-sm mb-1.5">
                                                <span className="font-medium text-white/80">{col.title}</span>
                                                <span className="text-white/40">{col.task_count} görev</span>
                                            </div>
                                            <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                                                <div 
                                                    className="h-full bg-violet-500 rounded-full transition-all" 
                                                    style={{ width: `${percentage}%` }}
                                                />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                    
                    {/* Activity Chart (Recharts) */}
                    <div className="xl:col-span-2 border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl rounded-2xl p-6 h-fit">
                        <h2 className="text-lg font-semibold text-white mb-4">Aktivite Dağılımı (Son 30 Gün)</h2>
                        {(!team.activity_distribution || team.activity_distribution.length === 0) ? (
                            <div className="text-sm text-white/30 text-center py-12">Yeterli aktivite verisi yok.</div>
                        ) : (
                            <div className="h-64 mt-4 text-xs">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={team.activity_distribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.5)' }} axisLine={false} tickLine={false} />
                                        <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: 'rgba(255,255,255,0.5)' }} axisLine={false} tickLine={false} />
                                        <Tooltip 
                                            cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                                            contentStyle={{ backgroundColor: '#09090b', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                                            itemStyle={{ color: '#fff' }}
                                        />
                                        <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Aksyion Sayısı" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-8">
                    {/* Members List */}
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl overflow-hidden h-fit">
                        <div className="px-6 py-4 border-b border-white/[0.06]">
                            <h2 className="text-lg font-semibold text-white">Takım Üyeleri</h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-white/[0.04]">
                                        <th className="px-6 py-3 text-left text-[11px] font-semibold text-white/30 uppercase">Kullanıcı</th>
                                        <th className="px-6 py-3 text-left text-[11px] font-semibold text-white/30 uppercase">Rol</th>
                                        <th className="px-6 py-3 text-left text-[11px] font-semibold text-white/30 uppercase">Katılım</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.03]">
                                    {team.members.map((member) => (
                                        <tr key={member.id} className="hover:bg-white/[0.02] transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-white/[0.05] flex items-center justify-center text-xs font-semibold text-white/70 border border-white/[0.08]">
                                                        {member.full_name?.charAt(0)?.toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="text-sm font-medium text-white/90">{member.full_name}</div>
                                                        <div className="text-xs text-white/40 mt-0.5">{member.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                                    member.role === 'owner' 
                                                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                                        : member.role === 'admin'
                                                        ? 'bg-violet-500/10 text-violet-400 border-violet-500/20'
                                                        : 'bg-white/5 text-white/50 border-white/10'
                                                }`}>
                                                    {member.role.toUpperCase()}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-xs text-white/40">
                                                {new Date(member.created_at).toLocaleDateString('tr-TR')}
                                            </td>
                                        </tr>
                                    ))}
                                    {team.members.length === 0 && (
                                        <tr>
                                            <td colSpan={3} className="px-6 py-8 text-center text-sm text-white/40">
                                                Üye bulunamadı.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    )
}
