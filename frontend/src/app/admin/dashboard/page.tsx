'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAdminStore } from '@/stores/admin-store'
import { adminApi, type AdminHealth, type AdminIpRiskItem, type AdminLogItem, type AdminScorecardResponse, type AdminSecurityEvent, type AdminSecurityOverview, type AdminStats, type AdminTeamLicenseItem, type AdminUser, type AnnouncementSimulationResponse, type LicenseCapacityForecastItem } from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'

export default function AdminDashboardPage() {
    const router = useRouter()
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()
    const [stats, setStats] = useState<AdminStats | null>(null)
    const [health, setHealth] = useState<AdminHealth | null>(null)
    const [securityOverview, setSecurityOverview] = useState<AdminSecurityOverview | null>(null)
    const [securityEvents, setSecurityEvents] = useState<AdminSecurityEvent[]>([])
    const [ipRiskItems, setIpRiskItems] = useState<AdminIpRiskItem[]>([])
    const [teamLicenseItems, setTeamLicenseItems] = useState<AdminTeamLicenseItem[]>([])
    const [users, setUsers] = useState<AdminUser[]>([])
    const [logs, setLogs] = useState<AdminLogItem[]>([])
    const [loading, setLoading] = useState(true)
    const [resolvingSecurityEventId, setResolvingSecurityEventId] = useState<string | null>(null)
    const [toggling, setToggling] = useState<string | null>(null)
    const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean, userId: string, action: 'suspend' | 'activate' | 'make_admin' | 'remove_admin' } | null>(null)
    const [userPage, setUserPage] = useState(1)
    const [userTotal, setUserTotal] = useState(0)
    const [userTotalPages, setUserTotalPages] = useState(1)

    // Arama, filtreleme ve toplu islem state'leri
    const [searchQuery, setSearchQuery] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('')
    const [roleFilter, setRoleFilter] = useState('')
    const [selectedUsers, setSelectedUsers] = useState<string[]>([])
    const [bulkAction, setBulkAction] = useState<string | null>(null)
    const [bulkConfirmModalOpen, setBulkConfirmModalOpen] = useState(false)
    const usersTableScrollRef = useRef<HTMLDivElement | null>(null)
    const [panelMode, setPanelMode] = useState<'summary' | 'operations' | 'risk'>('summary')
    const [quickActionsOpen, setQuickActionsOpen] = useState(false)
    const [trend, setTrend] = useState({
        totalUsers: 0,
        activeUsers: 0,
        totalTeams: 0,
        totalTasks: 0,
        wsOrRisk: 0,
    })
    const [licenseForecastItems, setLicenseForecastItems] = useState<LicenseCapacityForecastItem[]>([])
    const [scorecard, setScorecard] = useState<AdminScorecardResponse | null>(null)
    const [announcementSim, setAnnouncementSim] = useState<AnnouncementSimulationResponse | null>(null)

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery)
            setUserPage(1)
        }, 500)
        return () => clearTimeout(timer)
    }, [searchQuery])

    useEffect(() => {
        setUserPage(1)
    }, [statusFilter, roleFilter])

    useEffect(() => {
        if (usersTableScrollRef.current) {
            usersTableScrollRef.current.scrollLeft = 0
        }
    }, [users])

    const fetchData = useCallback(async (isInitial = false) => {
        if (!adminToken) {
            if (isInitial) setLoading(false)
            return
        }
        try {
            const [statsData, healthData, securityData, securityEventsData, ipRiskData, teamLicenseData, usersData, logsData, forecastData, scorecardData, simData] = await Promise.all([
                adminApi.stats(adminToken),
                adminApi.health(adminToken),
                adminApi.securityOverview(adminToken),
                adminApi.securityEvents(adminToken, { page: 1, size: 8, status_filter: 'open' }),
                adminApi.ipRisk(adminToken),
                adminApi.teamLicenseOverview(adminToken),
                adminApi.users(adminToken, { 
                    page: userPage, 
                    size: 10,
                    search: debouncedSearch || undefined,
                    status_filter: statusFilter || undefined,
                    role_filter: roleFilter || undefined
                }),
                adminApi.logs(adminToken, { page: 1, size: 20 }),
                adminApi.teamLicenseForecast(adminToken),
                adminApi.scorecard(adminToken),
                adminApi.simulateAnnouncement(adminToken, { target_type: 'all' }),
            ])
            setStats(statsData)
            setHealth(healthData)
            setSecurityOverview(securityData)
            setSecurityEvents(securityEventsData.items ?? [])
            setIpRiskItems(ipRiskData.items ?? [])
            setTeamLicenseItems(teamLicenseData.items ?? [])
            setUsers(usersData.items)
            setUserTotal(usersData.total)
            setUserTotalPages(Math.ceil(usersData.total / 10) || 1)
            setLogs(logsData.items)
            setLicenseForecastItems(forecastData.items ?? [])
            setScorecard(scorecardData)
            setAnnouncementSim(simData)
            setTrend({
                totalUsers: stats ? statsData.total_users - stats.total_users : 0,
                activeUsers: stats ? statsData.active_users - stats.active_users : 0,
                totalTeams: stats ? statsData.total_teams - stats.total_teams : 0,
                totalTasks: stats ? statsData.total_tasks - stats.total_tasks : 0,
                wsOrRisk: securityOverview ? securityOverview.failed_logins_24h - securityData.failed_logins_24h : 0,
            })
        } catch (err: any) {
            console.error('Admin data fetch failed:', err)
            const status = err?.response?.status
            const detail = err?.response?.data?.detail
            if (status === 401 || status === 403) {
                useToastStore.getState().showToast('Oturum suresi doldu. Lutfen tekrar giris yapin.', 'error')
                router.replace('/admin/login')
                return
            }
            useToastStore.getState().showToast(detail || 'Dashboard verileri yuklenemedi.', 'error')
        } finally {
            if (isInitial) setLoading(false)
        }
    }, [adminToken, userPage, debouncedSearch, securityOverview, stats, statusFilter, roleFilter, router])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchData(true)
            
            // Auto-refresh every 60 seconds
            const intervalId = setInterval(() => {
                fetchData(false)
            }, 60000)

            return () => clearInterval(intervalId)
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchData])

    const toggleUserSelection = (userId: string) => {
        setSelectedUsers(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId])
    }

    const toggleAllUsers = () => {
        if (selectedUsers.length === users.length) {
            setSelectedUsers([])
        } else {
            setSelectedUsers(users.map(u => u.id))
        }
    }

    const handleBulkAction = async () => {
        if (!adminToken || !bulkAction || selectedUsers.length === 0) return;
        setLoading(true);
        try {
            let actionToSend = bulkAction
            let roleToSend: 'admin' | 'user' | undefined
            if (bulkAction === 'role_admin') {
                actionToSend = 'role_change'
                roleToSend = 'admin'
            } else if (bulkAction === 'role_user') {
                actionToSend = 'role_change'
                roleToSend = 'user'
            }
            const res = await adminApi.bulkUserAction(adminToken, selectedUsers, actionToSend, roleToSend);
            useToastStore.getState().showToast(res.message, 'success');
            setSelectedUsers([]);
            fetchData(false);
        } catch (err: any) {
            useToastStore.getState().showToast(err.response?.data?.detail || 'Toplu islem basarÄ±sÄ±z', 'error');
        } finally {
            setLoading(false);
            setBulkConfirmModalOpen(false);
            setBulkAction(null);
        }
    }

    const handleAction = async () => {
        if (!adminToken || !confirmModal) return;
        const { userId, action } = confirmModal;
        setToggling(userId);
        
        let updateData: { is_active?: boolean, is_superuser?: boolean } = {};
        if (action === 'suspend') updateData.is_active = false;
        else if (action === 'activate') updateData.is_active = true;
        else if (action === 'make_admin') updateData.is_superuser = true;
        else if (action === 'remove_admin') updateData.is_superuser = false;

        try {
            const updated = await adminApi.updateUser(adminToken, userId, updateData);
            setUsers((prev) =>
                prev.map((u) =>
                    u.id === updated.id ? { ...u, is_superuser: updated.is_superuser, is_active: updated.is_active } : u
                )
            );
            // Fetch fresh stats immediately
            const newStats = await adminApi.stats(adminToken);
            setStats(newStats);
            useToastStore.getState().showToast('Kullanici basarÄ±yla guncellendi.', 'success');
        } catch (err: any) {
            useToastStore.getState().showToast(err.response?.data?.detail || 'Islem basarÄ±sÄ±z', 'error');
        } finally {
            setToggling(null);
            setConfirmModal(null);
        }
    }

    const handleResolveSecurityEvent = async (eventId: string) => {
        if (!adminToken) return
        setResolvingSecurityEventId(eventId)
        try {
            await adminApi.resolveSecurityEvent(adminToken, eventId)
            useToastStore.getState().showToast('Security event cozuldu.', 'success')
            setSecurityEvents(prev => prev.filter(event => event.id !== eventId))
            const freshOverview = await adminApi.securityOverview(adminToken)
            setSecurityOverview(freshOverview)
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Security event cozulemedi', 'error')
        } finally {
            setResolvingSecurityEventId(null)
        }
    }

    const handleRevokeAllSessions = async () => {
        if (!adminToken) return
        const confirmed = window.confirm('Tum kullanÄ±cÄ± oturumlarÄ±nÄ± sonlandÄ±rmak istiyor musunuz?')
        if (!confirmed) return
        try {
            const res = await adminApi.revokeSessions(adminToken)
            useToastStore.getState().showToast(`${res.updated} oturum surumu guncellendi`, 'success')
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Oturumlar sonlandirilamadi', 'error')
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
                <div className="mb-8 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
                        <p className="text-sm text-white/40 mt-1">Sistem genelindeki istatistikler ve genel saglÄ±k durumu</p>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.05]">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <span className="text-xs font-medium text-white/60">CanlÄ± Veri (60s)</span>
                    </div>
                </div>
                <div className="mb-6 inline-flex rounded-2xl border border-white/[0.06] bg-white/[0.02] p-2 gap-2">
                    <button onClick={() => setPanelMode('summary')} className={`px-4 py-2 rounded-xl text-sm transition-colors ${panelMode === 'summary' ? 'bg-violet-500/20 text-violet-300' : 'text-white/50 hover:text-white/80'}`}>Ozet</button>
                    <button onClick={() => setPanelMode('operations')} className={`px-4 py-2 rounded-xl text-sm transition-colors ${panelMode === 'operations' ? 'bg-violet-500/20 text-violet-300' : 'text-white/50 hover:text-white/80'}`}>Operasyon</button>
                    <button onClick={() => setPanelMode('risk')} className={`px-4 py-2 rounded-xl text-sm transition-colors ${panelMode === 'risk' ? 'bg-violet-500/20 text-violet-300' : 'text-white/50 hover:text-white/80'}`}>Risk</button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-8">
                    <button
                        onClick={async () => {
                            if (!adminToken) return
                            try {
                                const res = await adminApi.enableCrisisMode(adminToken, {
                                    banner_message: 'Kriz Modu aktif: kayitlar kapatildi, guvenlik arttirildi.',
                                    force_2fa_for_all_users: true,
                                })
                                useToastStore.getState().showToast(`${res.message} · 2FA: ${res.forced_2fa_users}`, 'success')
                                fetchData(false)
                            } catch (err: any) {
                                useToastStore.getState().showToast(err?.response?.data?.detail || 'Kriz modu aktif edilemedi', 'error')
                            }
                        }}
                        className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-left hover:bg-red-500/15 transition-colors"
                    >
                        <p className="text-xs uppercase tracking-wider text-red-300/80">Kriz Modu</p>
                        <p className="text-sm font-semibold text-red-200 mt-1">Tek tikla aktif et</p>
                        <p className="text-xs text-red-200/70 mt-2">Kayit kapat + zorunlu 2FA + global banner</p>
                    </button>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                        <p className="text-xs uppercase tracking-wider text-white/35">Lisans Kapasite Tahmini</p>
                        <p className="text-sm font-semibold text-white mt-1">
                            {licenseForecastItems[0]?.estimated_days_to_limit !== null && licenseForecastItems[0]?.estimated_days_to_limit !== undefined
                                ? `Bu hizla ${licenseForecastItems[0].estimated_days_to_limit} gunde limit dolabilir`
                                : 'Tahmin icin yeterli buyume verisi yok'}
                        </p>
                        <p className="text-xs text-white/45 mt-2">{licenseForecastItems[0]?.team_name || 'Takim verisi yok'}</p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                        <p className="text-xs uppercase tracking-wider text-white/35">Planli Duyuru Simulasyonu</p>
                        <p className="text-sm font-semibold text-white mt-1">
                            {announcementSim ? `${announcementSim.estimated_reach_users} kullanici gorecek` : 'Hesaplaniyor...'}
                        </p>
                        <p className="text-xs text-white/45 mt-2">
                            {announcementSim ? `${announcementSim.estimated_reach_teams} takim kapsami` : ''}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                        <p className="text-xs uppercase tracking-wider text-white/35">Admin Skor Karti (Haftalik)</p>
                        <p className="text-xs text-white/80 mt-2">Cozulen event: {scorecard?.resolved_security_events_week ?? 0}</p>
                        <p className="text-xs text-white/80">Kapatilan yuksek risk: {scorecard?.mitigated_high_risk_events_week ?? 0}</p>
                        <p className="text-xs text-white/80">Tamamlanan toplu islem: {scorecard?.completed_bulk_actions_week ?? 0}</p>
                    </div>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-8">
                        {[...Array(5)].map((_, i) => (
                            <div key={i} className="h-28 rounded-2xl bg-white/[0.02] border border-white/[0.06] animate-pulse" />
                        ))}
                    </div>
                ) : (
                    <>
                        {/* Stats Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-8">
                            <StatCard
                                label="Toplam Kullanici"
                                value={stats?.total_users ?? 0}
                                trendValue={trend.totalUsers}
                                subtext={`${stats?.active_users ?? 0} Aktif, ${stats?.passive_users ?? 0} Pasif`}
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                                    </svg>
                                }
                                color="violet"
                            />
                            <StatCard
                                label="Yeni Kayit (Son 7 Gun)"
                                value={stats?.new_users_last_7_days ?? 0}
                                trendValue={trend.activeUsers}
                                subtext="Kayit Olanlar"
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                                    </svg>
                                }
                                color="emerald"
                            />
                            <StatCard
                                label="Toplam Takim"
                                value={stats?.total_teams ?? 0}
                                trendValue={trend.totalTeams}
                                subtext="Sistemdeki Tum Takimlar"
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
                                    </svg>
                                }
                                color="blue"
                            />
                            <StatCard
                                label="Toplam Gorev"
                                value={stats?.total_tasks ?? 0}
                                trendValue={trend.totalTasks}
                                subtext={
                                    Object.entries(stats?.tasks_by_status || {})
                                        .map(([k, v]) => `${k}: ${v}`)
                                        .join(' | ') || 'KayitlÄ± gorev yok'
                                }
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                                    </svg>
                                }
                                color="amber"
                            />
                            <StatCard
                                label="Aktif WebSocket"
                                value={stats?.active_ws_connections ?? 0}
                                trendValue={trend.wsOrRisk}
                                subtext="Redis Uzerinden"
                                icon={
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z" />
                                    </svg>
                                }
                                color="rose"
                            />
                        </div>

                        <div id="operations-center" className={`grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 ${(panelMode === 'risk') ? 'hidden' : ''}`}>
                            {/* Users Table */}
                            <div className="lg:col-span-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl flex flex-col h-[500px]">
                                <div className="px-6 py-4 border-b border-white/[0.06] flex-shrink-0">
                                    <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-4">
                                        <div>
                                            <h2 className="text-base font-semibold text-white">Kullanicilar</h2>
                                            <p className="text-xs text-white/30 mt-0.5">Sistemdeki tum kayÄ±tlÄ± kullanÄ±cÄ±lar ve yetki durumlarÄ±</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="relative">
                                                <input 
                                                    type="text" 
                                                    placeholder="Kullanici ara..." 
                                                    value={searchQuery}
                                                    onChange={e => setSearchQuery(e.target.value)}
                                                    className="w-full md:w-48 bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-1.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-violet-500/50 transition-colors"
                                                />
                                            </div>
                                            <select 
                                                value={statusFilter} 
                                                onChange={e => setStatusFilter(e.target.value)}
                                                className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-2 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500/50 appearance-none min-w-[100px]"
                                            >
                                                <option value="" className="bg-[#09090b]">Tum Durumlar</option>
                                                <option value="active" className="bg-[#09090b]">Aktif</option>
                                                <option value="passive" className="bg-[#09090b]">AskÄ±ya AlÄ±nmÄ±s</option>
                                            </select>
                                            <select 
                                                value={roleFilter} 
                                                onChange={e => setRoleFilter(e.target.value)}
                                                className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-2 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500/50 appearance-none min-w-[100px]"
                                            >
                                                <option value="" className="bg-[#09090b]">Tum Roller</option>
                                                <option value="admin" className="bg-[#09090b]">Admin</option>
                                                <option value="user" className="bg-[#09090b]">Normal Uye</option>
                                            </select>
                                        </div>
                                    </div>
                                    
                                    {selectedUsers.length > 0 && (
                                        <div className="bg-violet-500/10 border border-violet-500/20 rounded-lg p-2 px-4 flex items-center justify-between animate-in slide-in-from-top-2">
                                            <span className="text-sm font-medium text-violet-300">
                                                {selectedUsers.length} kullanÄ±cÄ± secildi
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <select
                                                    value={bulkAction || ''}
                                                    onChange={e => setBulkAction(e.target.value)}
                                                    className="bg-white/[0.05] border border-white/[0.1] rounded-md px-2 py-1 text-xs text-white focus:outline-none"
                                                >
                                                    <option value="" disabled className="bg-[#09090b]">Islem Sec</option>
                                                    <option value="suspend" className="bg-[#09090b]">AskÄ±ya Al</option>
                                                    <option value="activate" className="bg-[#09090b]">Aktif Et</option>
                                                    <option value="make_admin" className="bg-[#09090b]">Admin Yap</option>
                                                    <option value="remove_admin" className="bg-[#09090b]">Yetkiyi Al</option>
                                                    <option value="role_admin" className="bg-[#09090b]">Rol: Admin</option>
                                                    <option value="role_user" className="bg-[#09090b]">Rol: Kullanici</option>
                                                    <option value="force_2fa" className="bg-[#09090b]">2FA Zorunlu</option>
                                                    <option value="send_reset_mail" className="bg-[#09090b]">Sifre Reset Maili</option>
                                                    <option value="force_password_reset" className="bg-[#09090b]">Sifre Degisimi Zorunlu</option>
                                                </select>
                                                <button
                                                    onClick={() => setBulkConfirmModalOpen(true)}
                                                    disabled={!bulkAction}
                                                    className="px-3 py-1 bg-violet-500 hover:bg-violet-600 disabled:opacity-50 disabled:hover:bg-violet-500 text-white text-xs font-medium rounded-md transition-colors"
                                                >
                                                    Uygula
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div ref={usersTableScrollRef} dir="ltr" className="overflow-x-auto flex-1 p-0">
                                    <table className="w-full min-w-[820px]">
                                        <thead className="sticky top-0 bg-white/[0.02] backdrop-blur-md z-10 border-b border-white/[0.04]">
                                            <tr>
                                                <th className="px-6 py-3 text-left w-10">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={users.length > 0 && selectedUsers.length === users.length}
                                                        onChange={toggleAllUsers}
                                                        className="rounded border-white/[0.1] bg-white/[0.05] text-violet-500 focus:ring-violet-500/50 cursor-pointer"
                                                    />
                                                </th>
                                                <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Kullanici</th>
                                                <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Durum</th>
                                                <th className="px-6 py-3 text-left text-[10px] font-semibold text-white/30 uppercase tracking-wider">Yetki</th>
                                                <th className="px-6 py-3 text-right text-[10px] font-semibold text-white/30 uppercase tracking-wider">Islem</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/[0.03]">
                                            {users.map((user) => (
                                                <tr key={user.id} className="hover:bg-white/[0.02] transition-colors">
                                                    <td className="px-6 py-3.5 w-10">
                                                        <input 
                                                            type="checkbox" 
                                                            checked={selectedUsers.includes(user.id)}
                                                            onChange={() => toggleUserSelection(user.id)}
                                                            className="rounded border-white/[0.1] bg-white/[0.05] text-violet-500 focus:ring-violet-500/50 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        <Link href={`/admin/users/${user.id}`} className="flex items-center gap-3 group">
                                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-white/[0.08] flex items-center justify-center text-xs font-semibold text-violet-300 flex-shrink-0 group-hover:border-violet-400/50 transition-colors">
                                                                {user.full_name?.charAt(0)?.toUpperCase() || '?'}
                                                            </div>
                                                            <div>
                                                                <span className="block text-sm font-medium text-white/80 group-hover:text-white transition-colors">{user.full_name}</span>
                                                                <span className="block text-xs text-white/30 group-hover:text-white/50 transition-colors">{user.email}</span>
                                                            </div>
                                                        </Link>
                                                    </td>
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
                                                            <span className="text-xs text-white/20">â€”</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-3.5">
                                                        <div className="flex items-center justify-end gap-4">
                                                            <div className="flex items-center gap-1.5" title={user.is_active ? "AskÄ±ya Al" : "Aktif Et"}>
                                                                <span className="text-[10px] font-medium text-white/40">Aktif</span>
                                                                <button
                                                                    onClick={() => setConfirmModal({ isOpen: true, userId: user.id, action: user.is_active ? 'suspend' : 'activate' })}
                                                                    disabled={toggling === user.id}
                                                                    className="relative inline-flex h-4 w-7 flex-shrink-0 cursor-pointer items-center justify-center rounded-full focus:outline-none disabled:opacity-50 transition-colors"
                                                                >
                                                                    <span aria-hidden="true" className={`pointer-events-none absolute mx-auto h-3 w-7 rounded-full transition-colors duration-200 ease-in-out ${user.is_active ? 'bg-emerald-500/80' : 'bg-white/10'}`} />
                                                                    <span aria-hidden="true" className={`pointer-events-none absolute left-0 inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition-transform duration-200 ease-in-out ${user.is_active ? 'translate-x-3' : 'translate-x-0'}`} />
                                                                </button>
                                                            </div>
                                                            <div className="flex items-center gap-1.5" title={user.is_superuser ? "Yetkiyi Al" : "Admin Yap"}>
                                                                <span className="text-[10px] font-medium text-white/40">Admin</span>
                                                                <button
                                                                    onClick={() => setConfirmModal({ isOpen: true, userId: user.id, action: user.is_superuser ? 'remove_admin' : 'make_admin' })}
                                                                    disabled={toggling === user.id}
                                                                    className="relative inline-flex h-4 w-7 flex-shrink-0 cursor-pointer items-center justify-center rounded-full focus:outline-none disabled:opacity-50 transition-colors"
                                                                >
                                                                    <span aria-hidden="true" className={`pointer-events-none absolute mx-auto h-3 w-7 rounded-full transition-colors duration-200 ease-in-out ${user.is_superuser ? 'bg-violet-500/80' : 'bg-white/10'}`} />
                                                                    <span aria-hidden="true" className={`pointer-events-none absolute left-0 inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition-transform duration-200 ease-in-out ${user.is_superuser ? 'translate-x-3' : 'translate-x-0'}`} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {users.length === 0 && (
                                                <tr>
                                                    <td colSpan={4} className="px-6 py-12 text-center text-sm text-white/20">
                                                        Henuz kullanÄ±cÄ± bulunmuyor.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                {/* Pagination */}
                                <div className="px-6 py-4 border-t border-white/[0.06] flex items-center justify-between flex-shrink-0 bg-white/[0.01]">
                                    <div className="text-xs text-white/40">
                                        Toplam <span className="text-white font-medium">{userTotal}</span> kullanÄ±cÄ±
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button 
                                            onClick={() => setUserPage(p => Math.max(1, p - 1))}
                                            disabled={userPage === 1}
                                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                            Onceki
                                        </button>
                                        <span className="text-xs font-medium text-white/60 min-w-[3rem] text-center">
                                            {userPage} / {userTotalPages}
                                        </span>
                                        <button 
                                            onClick={() => setUserPage(p => Math.min(userTotalPages, p + 1))}
                                            disabled={userPage >= userTotalPages}
                                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                            Sonraki
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Recent Activities */}
                            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl flex flex-col h-[500px]">
                                <div className="px-6 py-4 border-b border-white/[0.06] flex-shrink-0">
                                    <h2 className="text-base font-semibold text-white">Son Aktiviteler</h2>
                                    <p className="text-xs text-white/30 mt-0.5">Sistemdeki son 20 etkinlik</p>
                                </div>
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    {logs.length > 0 ? (
                                        logs.map((log) => (
                                            <div key={log.id} className="flex gap-3 relative group">
                                                {/* Timeline line */}
                                                <div className="absolute top-8 bottom-[-16px] left-[11px] w-px bg-white/[0.05] group-last:hidden" />
                                                
                                                <div className="relative mt-1">
                                                    <div className="w-6 h-6 rounded-full bg-white/[0.05] border border-white/[0.1] flex items-center justify-center flex-shrink-0">
                                                        <svg className="w-3 h-3 text-white/40" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                                                        </svg>
                                                    </div>
                                                </div>
                                                <div className="flex-1 bg-white/[0.02] rounded-xl border border-white/[0.04] p-3 transition-colors hover:bg-white/[0.04]">
                                                    <div className="flex items-start justify-between gap-2 mb-1">
                                                        <p className="text-sm text-white/90 font-medium leading-snug">
                                                            {log.action}
                                                        </p>
                                                        <span className="text-[10px] text-white/30 whitespace-nowrap bg-white/[0.03] px-2 py-0.5 rounded-md">
                                                            {new Date(log.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] text-white/40">
                                                        {log.user_email && (
                                                            <div className="flex items-center gap-1">
                                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
                                                                <span>{log.user_email}</span>
                                                            </div>
                                                        )}
                                                        {log.team_name && (
                                                            <div className="flex items-center gap-1">
                                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" /></svg>
                                                                <span>{log.team_name}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="py-12 text-center text-sm text-white/20">
                                            Henuz aktivite bulunmuyor.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div id="risk-center" className={`grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 ${(panelMode === 'operations') ? 'hidden' : ''}`}>
                            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h2 className="text-base font-semibold text-white">CanlÄ± Sistem SaglÄ±gÄ±</h2>
                                        <p className="text-xs text-white/30 mt-0.5">DB, Redis ve cache durumu</p>
                                    </div>
                                    <span className="text-[11px] px-2 py-1 rounded-lg bg-white/[0.04] text-white/60">
                                        {health ? `${health.api_uptime_seconds}s uptime` : 'Yukleniyor'}
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    <HealthRow
                                        label="Database"
                                        status={health?.database.status ?? 'unknown'}
                                        latencyMs={health?.database.latency_ms ?? null}
                                        detail={health?.database.detail ?? null}
                                    />
                                    <HealthRow
                                        label="Redis"
                                        status={health?.redis.status ?? 'unknown'}
                                        latencyMs={health?.redis.latency_ms ?? null}
                                        detail={health?.redis.detail ?? null}
                                    />
                                </div>

                                <div className="mt-4 grid grid-cols-3 gap-3">
                                    <MiniMetric
                                        label="Stats Cache"
                                        value={health?.cache.admin_stats_cached ? 'Warm' : 'Cold'}
                                    />
                                    <MiniMetric
                                        label="Settings Cache"
                                        value={health?.cache.system_settings_cached ? 'Warm' : 'Cold'}
                                    />
                                    <MiniMetric
                                        label="WS Client"
                                        value={String(health?.active_ws_connections ?? 0)}
                                    />
                                </div>
                            </div>

                            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h2 className="text-base font-semibold text-white">Guvenlik Merkezi</h2>
                                        <p className="text-xs text-white/30 mt-0.5">24 saatlik risk sinyalleri ve acÄ±k olaylar</p>
                                    </div>
                                    <button
                                        onClick={handleRevokeAllSessions}
                                        className="text-[11px] px-2.5 py-1 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 transition-colors"
                                    >
                                        Tek TÄ±kla OturumlarÄ± Kapat
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mb-4">
                                    <MiniMetric label="BasarÄ±sÄ±z Login" value={String(securityOverview?.failed_logins_24h ?? 0)} />
                                    <MiniMetric label="Bloklanan Login" value={String(securityOverview?.blocked_logins_24h ?? 0)} />
                                    <MiniMetric label="AcÄ±k Olay" value={String(securityOverview?.unresolved_events ?? 0)} />
                                    <MiniMetric label="Yuksek Risk" value={String(securityOverview?.high_severity_open_events ?? 0)} />
                                </div>

                                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                    {securityEvents.length > 0 ? (
                                        securityEvents.map((event) => (
                                            <div key={event.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div>
                                                        <p className="text-sm font-medium text-white/90">{event.event_type}</p>
                                                        <p className="text-[11px] text-white/40 mt-0.5">
                                                            {event.email || 'bilinmeyen kullanÄ±cÄ±'} - {event.ip_address || 'IP yok'}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() => handleResolveSecurityEvent(event.id)}
                                                        disabled={resolvingSecurityEventId === event.id}
                                                        className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-60 transition-colors"
                                                    >
                                                        {resolvingSecurityEventId === event.id ? 'Cozuluyor...' : 'Cozuldu Isaretle'}
                                                    </button>
                                                </div>
                                                <div className="flex items-center gap-2 mt-2">
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${event.severity === 'critical' ? 'bg-red-500/20 text-red-300' : event.severity === 'high' ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'}`}>
                                                        {event.severity}
                                                    </span>
                                                    <span className="text-[10px] text-white/35">
                                                        {new Date(event.occurred_at).toLocaleString('tr-TR')}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-sm text-white/35 py-4 text-center">AcÄ±k security event yok.</div>
                                    )}
                                </div>

                                <div className="mt-4">
                                    <p className="text-xs text-white/40 mb-2">IP Risk Skoru (24s)</p>
                                    <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                                        {ipRiskItems.length === 0 ? (
                                            <div className="text-xs text-white/30">Riskli IP kaydÄ± bulunmuyor.</div>
                                        ) : (
                                            ipRiskItems.slice(0, 6).map((ip) => (
                                                <div key={ip.ip_address} className="flex items-center justify-between text-[11px] border border-white/[0.06] rounded-lg px-2 py-1.5">
                                                    <span className="text-white/80">{ip.ip_address}</span>
                                                    <span className="text-amber-300 font-semibold">Risk {ip.risk_score}</span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6 mb-8">
                            <h2 className="text-base font-semibold text-white mb-1">Takim ve Lisans Kontrolu</h2>
                            <p className="text-xs text-white/30 mb-4">Takim kapasite ve modul kullanÄ±m gorunumu</p>
                            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                {teamLicenseItems.length === 0 ? (
                                    <div className="text-sm text-white/35 py-4">Takim verisi bulunamadÄ±.</div>
                                ) : (
                                    teamLicenseItems.map((item) => (
                                        <div key={item.team_id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-medium text-white">{item.team_name}</p>
                                                <span className="text-xs text-white/60">{item.member_count}/{item.member_limit} kisi</span>
                                            </div>
                                            <p className="text-[11px] text-white/40 mt-1">
                                                Doluluk: %{item.member_fill_ratio} - Modul: {item.modules.join(', ') || 'yok'}
                                            </p>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>

            <div className="fixed right-0 top-16 z-40">
                <div className={`relative w-[240px] rounded-l-2xl border border-white/[0.08] bg-[#0c0c10]/95 p-3 shadow-2xl shadow-black/40 transition-transform duration-300 ${quickActionsOpen ? 'translate-x-0' : 'translate-x-[calc(100%-2rem)]'}`}>
                    <button
                        onClick={() => setQuickActionsOpen((prev) => !prev)}
                        className="absolute left-0 top-6 -translate-x-full h-14 w-8 rounded-l-xl border border-r-0 border-white/[0.08] bg-[#151521] text-white/80 hover:text-white transition-colors"
                        aria-label="Hizli aksiyon panelini ac kapa"
                    >
                        <svg
                            className={`mx-auto h-4 w-4 transition-transform duration-300 ${quickActionsOpen ? 'rotate-180' : 'rotate-0'}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2.5}
                            stroke="currentColor"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                        </svg>
                    </button>
                    <p className="text-[10px] uppercase tracking-wider text-white/35 mb-2">Hizli Aksiyon</p>
                    <div className="space-y-2">
                        <button onClick={handleRevokeAllSessions} className="w-full text-left text-xs rounded-lg px-3 py-2 bg-red-500/15 text-red-300 hover:bg-red-500/25 transition-colors">
                            Tum oturumlari kapat
                        </button>
                        <Link href="/admin/settings" className="block text-xs rounded-lg px-3 py-2 bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition-colors">
                            Ayarlar ve duyuru planlayici
                        </Link>
                        <Link href="/admin/users" className="block text-xs rounded-lg px-3 py-2 bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition-colors">
                            Toplu kullanici islemleri
                        </Link>
                        <button onClick={() => setPanelMode('risk')} className="w-full text-left text-xs rounded-lg px-3 py-2 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition-colors">
                            Risk paneline gec
                        </button>
                    </div>
                </div>
            </div>

            {/* Confirmation Modal */}
            {confirmModal && confirmModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-[#09090b] border border-white/[0.06] rounded-2xl p-6 w-full max-w-sm shadow-2xl relative">
                        <h3 className="text-lg font-semibold text-white mb-2">Onay Gerekiyor</h3>
                        <p className="text-sm text-white/60 mb-6">
                            {confirmModal.action === 'suspend' && 'Bu kullanÄ±cÄ±yÄ± askÄ±ya almak istediginize emin misiniz? Kullanici sisteme giris yapamayacak.'}
                            {confirmModal.action === 'activate' && 'Bu kullanÄ±cÄ±yÄ± aktif etmek istediginize emin misiniz?'}
                            {confirmModal.action === 'make_admin' && 'Bu kullanÄ±cÄ±ya super yonetici (admin) yetkisi vermek istediginize emin misiniz?'}
                            {confirmModal.action === 'remove_admin' && 'Bu kullanÄ±cÄ±nÄ±n super yonetici yetkisini almak istediginize emin misiniz?'}
                        </p>
                        <div className="flex items-center justify-end gap-3">
                            <button
                                onClick={() => setConfirmModal(null)}
                                disabled={toggling === confirmModal.userId}
                                className="px-4 py-2 rounded-lg text-sm font-medium bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition-colors"
                            >
                                Iptal
                            </button>
                            <button
                                onClick={handleAction}
                                disabled={toggling === confirmModal.userId}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                                    ['suspend', 'remove_admin'].includes(confirmModal.action) 
                                        ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' 
                                        : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                                }`}
                            >
                                {toggling === confirmModal.userId && (
                                    <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                )}
                                Onayla
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Action Confirm Modal */}
            {bulkConfirmModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-[#09090b] border border-white/[0.06] rounded-2xl p-6 w-full max-w-sm shadow-2xl relative">
                        <h3 className="text-lg font-semibold text-white mb-2">Toplu Islem OnayÄ±</h3>
                        <p className="text-sm text-white/60 mb-6">
                            Secili {selectedUsers.length} kullanÄ±cÄ± icin <strong>
                                {bulkAction === 'suspend' && 'AskÄ±ya Alma'}
                                {bulkAction === 'activate' && 'Aktif Etme'}
                                {bulkAction === 'make_admin' && 'Admin Yapma'}
                                {bulkAction === 'remove_admin' && 'Admin Yetkisini Alma'}
                                {bulkAction === 'role_admin' && 'Rolu Admin Yapma'}
                                {bulkAction === 'role_user' && 'Rolu Kullanici Yapma'}
                                {bulkAction === 'force_2fa' && '2FA Zorunlu Yapma'}
                                {bulkAction === 'send_reset_mail' && 'Sifre Reset Maili Gonderme'}
                                {bulkAction === 'force_password_reset' && 'Sifre Degisimini Zorunlu KÄ±lma'}
                            </strong> islemini uygulamak istediginize emin misiniz?
                        </p>
                        <div className="flex items-center justify-end gap-3">
                            <button
                                onClick={() => setBulkConfirmModalOpen(false)}
                                disabled={loading}
                                className="px-4 py-2 rounded-lg text-sm font-medium bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition-colors"
                            >
                                Iptal
                            </button>
                            <button
                                onClick={handleBulkAction}
                                disabled={loading}
                                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 bg-violet-500/20 text-violet-400 hover:bg-violet-500/30"
                            >
                                {loading && (
                                    <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                )}
                                Onayla
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}

/* â”€â”€ Stat Card Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function StatCard({
    label,
    value,
    trendValue,
    subtext,
    icon,
    color,
}: {
    label: string
    value: number
    trendValue?: number
    subtext?: string
    icon: React.ReactNode
    color: 'violet' | 'blue' | 'emerald' | 'amber' | 'rose'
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
        rose: {
            bg: 'from-rose-500/10 to-pink-500/10',
            iconBg: 'bg-rose-500/15',
            iconText: 'text-rose-400',
            border: 'border-rose-500/10',
        },
    }

    const c = colorMap[color]

    return (
        <div className={`rounded-2xl border border-white/[0.06] ${c.border} bg-gradient-to-br ${c.bg} p-5 relative overflow-hidden group hover:border-white/[0.1] transition-all duration-300 flex flex-col justify-between`}>
            <div className="flex items-start justify-between mb-2">
                <div>
                    <p className="text-xs font-medium text-white/40 mb-1">{label}</p>
                    <p className="text-3xl font-bold text-white tracking-tight">{value}</p>
                </div>
                <div className={`p-2.5 rounded-xl ${c.iconBg} ${c.iconText}`}>
                    {icon}
                </div>
            </div>
            {subtext && (
                <div className="mt-2">
                    <div className="text-[10px] text-white/30 font-medium truncate max-w-full">{subtext}</div>
                    {typeof trendValue === 'number' && (
                        <span className={`inline-flex mt-2 text-[10px] px-2 py-0.5 rounded-full border ${trendValue >= 0 ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' : 'text-red-300 bg-red-500/15 border-red-500/30'}`}>
                            {trendValue >= 0 ? '+' : ''}{trendValue} degisim
                        </span>
                    )}
                </div>
            )}
        </div>
    )
}

function HealthRow({
    label,
    status,
    latencyMs,
    detail,
}: {
    label: string
    status: string
    latencyMs: number | null
    detail: string | null
}) {
    const ok = status === 'healthy'
    return (
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-white/85 font-medium">{label}</p>
                <span className={`text-[11px] px-2 py-0.5 rounded-full ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>
                    {ok ? 'healthy' : status}
                </span>
            </div>
            <p className="text-[11px] text-white/40 mt-1">
                {latencyMs !== null ? `${latencyMs} ms` : 'latency yok'}
            </p>
            {!ok && detail && <p className="text-[10px] text-red-300/80 mt-1 truncate">{detail}</p>}
        </div>
    )
}

function MiniMetric({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/35">{label}</p>
            <p className="text-sm font-semibold text-white mt-1">{value}</p>
        </div>
    )
}




