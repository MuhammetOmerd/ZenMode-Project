'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminStore } from '@/stores/admin-store'
import { adminApi, type AdminStats, type AdminUser } from '@/lib/api'

export default function AdminDashboardPage() {
    const router = useRouter()
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()
    const [stats, setStats] = useState<AdminStats | null>(null)
    const [users, setUsers] = useState<AdminUser[]>([])
    const [loading, setLoading] = useState(true)
    const [toggling, setToggling] = useState<string | null>(null)

    const fetchData = useCallback(async () => {
        if (!adminToken) return
        try {
            const [statsData, usersData] = await Promise.all([
                adminApi.stats(adminToken),
                adminApi.users(adminToken),
            ])
            setStats(statsData)
            setUsers(usersData)
        } catch (err) {
            console.error('Admin data fetch failed:', err)
        } finally {
            setLoading(false)
        }
    }, [adminToken])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchData()
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchData])

    const handleToggleSuperuser = async (userId: string) => {
        if (!adminToken) return
        setToggling(userId)
        try {
            const updated = await adminApi.toggleSuperuser(adminToken, userId)
            setUsers((prev) =>
                prev.map((u) =>
                    u.id === updated.id ? { ...u, is_superuser: updated.is_superuser } : u
                )
            )
            // Update stats
            const newStats = await adminApi.stats(adminToken)
            setStats(newStats)
        } catch (err: any) {
            alert(err.response?.data?.detail || 'İşlem başarısız')
        } finally {
            setToggling(null)
        }
    }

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
                <div className="mb-8">
                    <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
                    <p className="text-sm text-white/40 mt-1">Sistem genelindeki istatistikler ve kullanıcı yönetimi</p>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                        {[...Array(4)].map((_, i) => (
                            <div key={i} className="h-28 rounded-2xl bg-white/[0.02] border border-white/[0.06] animate-pulse" />
                        ))}
                    </div>
                ) : (
                    <>
                        {/* Stats Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                            <StatCard
                                label="Toplam Kullanıcı"
                                value={stats?.total_users ?? 0}
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                                    </svg>
                                }
                                color="violet"
                            />
                            <StatCard
                                label="Toplam Takım"
                                value={stats?.total_teams ?? 0}
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                                    </svg>
                                }
                                color="blue"
                            />
                            <StatCard
                                label="Toplam Görev"
                                value={stats?.total_tasks ?? 0}
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
                                    </svg>
                                }
                                color="emerald"
                            />
                            <StatCard
                                label="Superuser Sayısı"
                                value={stats?.superuser_count ?? 0}
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                                    </svg>
                                }
                                color="amber"
                            />
                        </div>

                        {/* Users Table */}
                        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl overflow-hidden">
                            <div className="px-6 py-4 border-b border-white/[0.06]">
                                <h2 className="text-base font-semibold text-white">Kullanıcılar</h2>
                                <p className="text-xs text-white/30 mt-0.5">Tüm kayıtlı kullanıcılar ve yetki durumları</p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-white/[0.04]">
                                            <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Kullanıcı</th>
                                            <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Email</th>
                                            <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Durum</th>
                                            <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Superuser</th>
                                            <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Kayıt</th>
                                            <th className="px-6 py-3 text-right text-[10px] font-semibold text-white/30 uppercase tracking-wider">İşlem</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.03]">
                                        {users.map((user) => (
                                            <tr key={user.id} className="hover:bg-white/[0.02] transition-colors">
                                                <td className="px-6 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-white/[0.08] flex items-center justify-center text-xs font-semibold text-violet-300">
                                                            {user.full_name?.charAt(0)?.toUpperCase() || '?'}
                                                        </div>
                                                        <span className="text-sm font-medium text-white/80">{user.full_name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3.5 text-sm text-white/40">{user.email}</td>
                                                <td className="px-6 py-3.5">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                                        user.is_active 
                                                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                                                    }`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-400' : 'bg-red-400'}`} />
                                                        {user.is_active ? 'Aktif' : 'Pasif'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3.5">
                                                    {user.is_superuser ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                                                            </svg>
                                                            Admin
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-white/20">—</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3.5 text-xs text-white/25">
                                                    {user.created_at ? new Date(user.created_at).toLocaleDateString('tr-TR') : '—'}
                                                </td>
                                                <td className="px-6 py-3.5 text-right">
                                                    <button
                                                        onClick={() => handleToggleSuperuser(user.id)}
                                                        disabled={toggling === user.id}
                                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 disabled:opacity-50 ${
                                                            user.is_superuser
                                                                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20'
                                                                : 'bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 border border-violet-500/20'
                                                        }`}
                                                    >
                                                        {toggling === user.id ? (
                                                            <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                                            </svg>
                                                        ) : user.is_superuser ? (
                                                            'Yetkiyi Kaldır'
                                                        ) : (
                                                            'Admin Yap'
                                                        )}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {users.length === 0 && (
                                <div className="px-6 py-12 text-center text-sm text-white/20">
                                    Henüz kullanıcı bulunmuyor.
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </main>
    )
}

/* ── Stat Card Component ─────────────────────────────────────────── */
function StatCard({
    label,
    value,
    icon,
    color,
}: {
    label: string
    value: number
    icon: React.ReactNode
    color: 'violet' | 'blue' | 'emerald' | 'amber'
}) {
    const colorMap = {
        violet: {
            bg: 'from-violet-500/10 to-purple-500/10',
            iconBg: 'bg-violet-500/15',
            iconText: 'text-violet-400',
            border: 'border-violet-500/10',
        },
        blue: {
            bg: 'from-blue-500/10 to-cyan-500/10',
            iconBg: 'bg-blue-500/15',
            iconText: 'text-blue-400',
            border: 'border-blue-500/10',
        },
        emerald: {
            bg: 'from-emerald-500/10 to-green-500/10',
            iconBg: 'bg-emerald-500/15',
            iconText: 'text-emerald-400',
            border: 'border-emerald-500/10',
        },
        amber: {
            bg: 'from-amber-500/10 to-orange-500/10',
            iconBg: 'bg-amber-500/15',
            iconText: 'text-amber-400',
            border: 'border-amber-500/10',
        },
    }

    const c = colorMap[color]

    return (
        <div className={`rounded-2xl border border-white/[0.06] ${c.border} bg-gradient-to-br ${c.bg} p-5 relative overflow-hidden group hover:border-white/[0.1] transition-all duration-300`}>
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-xs font-medium text-white/40 mb-1">{label}</p>
                    <p className="text-3xl font-bold text-white tracking-tight">{value}</p>
                </div>
                <div className={`p-2.5 rounded-xl ${c.iconBg} ${c.iconText}`}>
                    {icon}
                </div>
            </div>
        </div>
    )
}
