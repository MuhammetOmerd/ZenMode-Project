'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAdminStore } from '@/stores/admin-store'
import {
    adminApi,
    type AdminDashboardTablePreferences,
    type AdminHealth,
    type AdminIpRiskItem,
    type AdminLogItem,
    type AdminRiskHeatmapResponse,
    type AdminScorecardResponse,
    type AdminSecurityEvent,
    type AdminSecurityOverview,
    type AdminStats,
    type AdminTeamLicenseItem,
    type AdminUser,
    type AnnouncementSimulationResponse,
    type LicenseCapacityForecastItem,
} from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'

type ConfirmAction = 'suspend' | 'activate' | 'make_admin' | 'remove_admin'
type PanelMode = 'summary' | 'operations' | 'risk'
type ColumnKey = 'status' | 'role' | 'security' | 'actions'

type EditDraft = {
    full_name: string
    email: string
    is_active: boolean
    is_superuser: boolean
    two_factor_required: boolean
}

const TABLE_COLUMNS: Array<{ key: ColumnKey; label: string }> = [
    { key: 'status', label: 'Durum' },
    { key: 'role', label: 'Rol' },
    { key: 'security', label: 'Guvenlik' },
    { key: 'actions', label: 'Aksiyon' },
]

const defaultTablePrefs: AdminDashboardTablePreferences = {
    hidden_columns: [],
    sticky_first_column: true,
    saved_views: [],
    active_view_id: null,
}

function makePresetId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export default function AdminDashboardPage() {
    const router = useRouter()
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()

    const [stats, setStats] = useState<AdminStats | null>(null)
    const [health, setHealth] = useState<AdminHealth | null>(null)
    const [securityOverview, setSecurityOverview] = useState<AdminSecurityOverview | null>(null)
    const [securityEvents, setSecurityEvents] = useState<AdminSecurityEvent[]>([])
    const [ipRiskItems, setIpRiskItems] = useState<AdminIpRiskItem[]>([])
    const [riskHeatmap, setRiskHeatmap] = useState<AdminRiskHeatmapResponse | null>(null)
    const [teamLicenseItems, setTeamLicenseItems] = useState<AdminTeamLicenseItem[]>([])
    const [users, setUsers] = useState<AdminUser[]>([])
    const [logs, setLogs] = useState<AdminLogItem[]>([])
    const [loading, setLoading] = useState(true)
    const [resolvingSecurityEventId, setResolvingSecurityEventId] = useState<string | null>(null)
    const [toggling, setToggling] = useState<string | null>(null)
    const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; userId: string; action: ConfirmAction } | null>(null)
    const [userPage, setUserPage] = useState(1)
    const [userTotal, setUserTotal] = useState(0)
    const [userTotalPages, setUserTotalPages] = useState(1)

    const [searchQuery, setSearchQuery] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('')
    const [roleFilter, setRoleFilter] = useState('')
    const [selectedUsers, setSelectedUsers] = useState<string[]>([])
    const [bulkAction, setBulkAction] = useState<string | null>(null)
    const [bulkConfirmModalOpen, setBulkConfirmModalOpen] = useState(false)

    const [panelMode, setPanelMode] = useState<PanelMode>('summary')
    const [quickActionsOpen, setQuickActionsOpen] = useState(false)

    const [licenseForecastItems, setLicenseForecastItems] = useState<LicenseCapacityForecastItem[]>([])
    const [scorecard, setScorecard] = useState<AdminScorecardResponse | null>(null)
    const [announcementSim, setAnnouncementSim] = useState<AnnouncementSimulationResponse | null>(null)

    const [tablePrefs, setTablePrefs] = useState<AdminDashboardTablePreferences>(defaultTablePrefs)
    const [presetName, setPresetName] = useState('')
    const [savingPrefs, setSavingPrefs] = useState(false)
    const [editingUserId, setEditingUserId] = useState<string | null>(null)
    const [editDraft, setEditDraft] = useState<EditDraft | null>(null)
    const [savedGlowKey, setSavedGlowKey] = useState<string | null>(null)

    const usersTableScrollRef = useRef<HTMLDivElement | null>(null)

    const visibleColumns = useMemo(() => {
        const hidden = new Set(tablePrefs.hidden_columns)
        return TABLE_COLUMNS.filter((col) => !hidden.has(col.key))
    }, [tablePrefs.hidden_columns])

    const maxHeatScore = useMemo(() => {
        if (!riskHeatmap?.days?.length) return 0
        return Math.max(...riskHeatmap.days.flatMap((d) => d.hourly_scores), 0)
    }, [riskHeatmap])

    const fetchData = useCallback(async (isInitial = false) => {
        if (!adminToken) {
            if (isInitial) setLoading(false)
            return
        }

        try {
            const results = await Promise.allSettled([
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
                    role_filter: roleFilter || undefined,
                }),
                adminApi.logs(adminToken, { page: 1, size: 20 }),
                adminApi.teamLicenseForecast(adminToken),
                adminApi.scorecard(adminToken),
                adminApi.simulateAnnouncement(adminToken, { target_type: 'all' }),
                adminApi.getPreferences(adminToken),
                adminApi.riskHeatmap(adminToken, 7),
            ])

            const ok = <T,>(idx: number): T | null => {
                const r = results[idx]
                return r.status === 'fulfilled' ? (r.value as T) : null
            }

            const statsData = ok<AdminStats>(0)
            const healthData = ok<AdminHealth>(1)
            const securityData = ok<AdminSecurityOverview>(2)
            const securityEventsData = ok<{ items: AdminSecurityEvent[] }>(3)
            const ipRiskData = ok<{ items: AdminIpRiskItem[] }>(4)
            const teamLicenseData = ok<{ items: AdminTeamLicenseItem[] }>(5)
            const usersData = ok<{ items: AdminUser[]; total: number }>(6)
            const logsData = ok<{ items: AdminLogItem[] }>(7)
            const forecastData = ok<{ items: LicenseCapacityForecastItem[] }>(8)
            const scorecardData = ok<AdminScorecardResponse>(9)
            const simData = ok<AnnouncementSimulationResponse>(10)
            const prefData = ok<{ dashboard_table: AdminDashboardTablePreferences }>(11)
            const heatmapData = ok<AdminRiskHeatmapResponse>(12)

            if (statsData) setStats(statsData)
            if (healthData) setHealth(healthData)
            if (securityData) setSecurityOverview(securityData)
            if (securityEventsData) setSecurityEvents(securityEventsData.items ?? [])
            if (ipRiskData) setIpRiskItems(ipRiskData.items ?? [])
            if (teamLicenseData) setTeamLicenseItems(teamLicenseData.items ?? [])
            if (usersData) {
                setUsers(usersData.items ?? [])
                setUserTotal(usersData.total ?? 0)
                setUserTotalPages(Math.ceil((usersData.total ?? 0) / 10) || 1)
            }
            if (logsData) setLogs(logsData.items ?? [])
            if (forecastData) setLicenseForecastItems(forecastData.items ?? [])
            if (scorecardData) setScorecard(scorecardData)
            if (simData) setAnnouncementSim(simData)
            if (prefData) setTablePrefs({ ...defaultTablePrefs, ...(prefData.dashboard_table || {}) })
            if (heatmapData) setRiskHeatmap(heatmapData)

            const failedCount = results.filter((r) => r.status === 'rejected').length
            if (failedCount > 0) {
                useToastStore.getState().showToast(`Bazi dashboard verileri su an alinamadi (${failedCount}).`, 'error')
            }
        } catch (err: any) {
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
    }, [adminToken, userPage, debouncedSearch, statusFilter, roleFilter, router])

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery)
            setUserPage(1)
        }, 400)
        return () => clearTimeout(timer)
    }, [searchQuery])

    useEffect(() => {
        setUserPage(1)
    }, [statusFilter, roleFilter])

    useEffect(() => {
        if (usersTableScrollRef.current) usersTableScrollRef.current.scrollLeft = 0
    }, [users])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchData(true)
            const id = setInterval(() => fetchData(false), 60000)
            return () => clearInterval(id)
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchData])

    const persistTablePrefs = useCallback(async (nextPrefs: AdminDashboardTablePreferences, successText?: string) => {
        if (!adminToken) return
        setSavingPrefs(true)
        try {
            const response = await adminApi.updatePreferences(adminToken, nextPrefs)
            setTablePrefs({ ...defaultTablePrefs, ...(response.dashboard_table || {}) })
            if (successText) {
                useToastStore.getState().showToast(successText, 'success')
                setSavedGlowKey(`prefs-${Date.now()}`)
            }
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Gorunum ayari kaydedilemedi', 'error')
        } finally {
            setSavingPrefs(false)
        }
    }, [adminToken])

    const updateLocalAndPersist = async (partial: Partial<AdminDashboardTablePreferences>, successText?: string) => {
        const nextPrefs: AdminDashboardTablePreferences = { ...tablePrefs, ...partial }
        setTablePrefs(nextPrefs)
        await persistTablePrefs(nextPrefs, successText)
    }

    const toggleUserSelection = (userId: string) => {
        setSelectedUsers((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]))
    }

    const toggleAllUsers = () => {
        if (selectedUsers.length === users.length) setSelectedUsers([])
        else setSelectedUsers(users.map((u) => u.id))
    }

    const handleBulkAction = async () => {
        if (!adminToken || !bulkAction || selectedUsers.length === 0) return
        setLoading(true)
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
            const res = await adminApi.bulkUserAction(adminToken, selectedUsers, actionToSend, roleToSend)
            useToastStore.getState().showToast(res.message, 'success')
            setSelectedUsers([])
            await fetchData(false)
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Toplu islem basarisiz', 'error')
        } finally {
            setLoading(false)
            setBulkConfirmModalOpen(false)
            setBulkAction(null)
        }
    }

    const handleAction = async () => {
        if (!adminToken || !confirmModal) return
        const { userId, action } = confirmModal
        setToggling(userId)

        const updateData: { is_active?: boolean; is_superuser?: boolean } = {}
        if (action === 'suspend') updateData.is_active = false
        if (action === 'activate') updateData.is_active = true
        if (action === 'make_admin') updateData.is_superuser = true
        if (action === 'remove_admin') updateData.is_superuser = false

        try {
            const updated = await adminApi.updateUser(adminToken, userId, updateData)
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)))
            useToastStore.getState().showToast('Kullanici guncellendi.', 'success')
            setSavedGlowKey(userId)
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Islem basarisiz', 'error')
        } finally {
            setToggling(null)
            setConfirmModal(null)
        }
    }

    const startInlineEdit = (user: AdminUser) => {
        setEditingUserId(user.id)
        setEditDraft({
            full_name: user.full_name || '',
            email: user.email || '',
            is_active: Boolean(user.is_active),
            is_superuser: Boolean(user.is_superuser),
            two_factor_required: Boolean(user.two_factor_required),
        })
    }

    const saveInlineEdit = async (userId: string) => {
        if (!adminToken || !editDraft) return
        setToggling(userId)
        try {
            const updated = await adminApi.updateUser(adminToken, userId, {
                full_name: editDraft.full_name,
                email: editDraft.email,
                is_active: editDraft.is_active,
                is_superuser: editDraft.is_superuser,
                two_factor_required: editDraft.two_factor_required,
            })
            setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updated } : u)))
            useToastStore.getState().showToast('Satir ici duzenleme kaydedildi.', 'success')
            setEditingUserId(null)
            setEditDraft(null)
            setSavedGlowKey(userId)
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Duzenleme kaydedilemedi', 'error')
        } finally {
            setToggling(null)
        }
    }

    const handleResolveSecurityEvent = async (eventId: string) => {
        if (!adminToken) return
        setResolvingSecurityEventId(eventId)
        try {
            await adminApi.resolveSecurityEvent(adminToken, eventId)
            setSecurityEvents((prev) => prev.filter((event) => event.id !== eventId))
            useToastStore.getState().showToast('Security event cozuldu.', 'success')
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Security event cozulemedi', 'error')
        } finally {
            setResolvingSecurityEventId(null)
        }
    }

    const handleRevokeAllSessions = async () => {
        if (!adminToken) return
        const confirmed = window.confirm('Tum kullanici oturumlari sonlandirilacak. Devam etmek istiyor musun?')
        if (!confirmed) return
        try {
            const res = await adminApi.revokeSessions(adminToken)
            useToastStore.getState().showToast(`${res.updated} oturum surumu guncellendi`, 'success')
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Oturumlar sonlandirilamadi', 'error')
        }
    }

    const handleEnableCrisisMode = async () => {
        if (!adminToken) return
        const confirmed = window.confirm('Kriz modu aktif edilsin mi? Bu islem yeni kayitlari kapatir ve 2FA zorunlu yapar.')
        if (!confirmed) return
        try {
            const res = await adminApi.enableCrisisMode(adminToken, {
                banner_message: 'Kriz modu aktif: Yeni kayitlar gecici olarak kapatildi.',
                force_2fa_for_all_users: true,
            })
            useToastStore.getState().showToast(`${res.message} · Zorunlu 2FA: ${res.forced_2fa_users}`, 'success')
            await fetchData(false)
        } catch (err: any) {
            useToastStore.getState().showToast(err?.response?.data?.detail || 'Kriz modu aktif edilemedi', 'error')
        }
    }

    const onToggleColumn = async (key: ColumnKey) => {
        const hidden = new Set(tablePrefs.hidden_columns)
        if (hidden.has(key)) hidden.delete(key)
        else hidden.add(key)
        await updateLocalAndPersist({ hidden_columns: Array.from(hidden) }, 'Kolon gorunumu kaydedildi')
    }

    const onSavePreset = async () => {
        const name = presetName.trim()
        if (!name) {
            useToastStore.getState().showToast('Preset adi girin.', 'error')
            return
        }
        const preset = {
            id: makePresetId(),
            name,
            hidden_columns: tablePrefs.hidden_columns,
            sticky_first_column: tablePrefs.sticky_first_column,
        }
        const next = [...tablePrefs.saved_views, preset]
        setPresetName('')
        await updateLocalAndPersist({ saved_views: next, active_view_id: preset.id }, 'Preset kaydedildi')
    }

    const onApplyPreset = async (presetId: string) => {
        const preset = tablePrefs.saved_views.find((x) => x.id === presetId)
        if (!preset) return
        await updateLocalAndPersist(
            {
                hidden_columns: preset.hidden_columns,
                sticky_first_column: preset.sticky_first_column,
                active_view_id: preset.id,
            },
            'Preset uygulandi'
        )
    }

    const onDeletePreset = async (presetId: string) => {
        const next = tablePrefs.saved_views.filter((x) => x.id !== presetId)
        const activeId = tablePrefs.active_view_id === presetId ? null : tablePrefs.active_view_id
        await updateLocalAndPersist({ saved_views: next, active_view_id: activeId }, 'Preset silindi')
    }

    if (!_hasHydrated || !isAdminAuthenticated) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-[#09090b]">
                <div className="h-8 w-8 rounded-full border-4 border-violet-500 border-t-transparent animate-spin" />
            </main>
        )
    }

    return (
        <main className="min-h-[calc(100vh-3.5rem)] bg-[hsl(var(--surface-0))] text-[hsl(var(--text-primary))] relative">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[680px] h-[280px] bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.12),transparent_70%)] pointer-events-none" />
            <div className="mx-auto max-w-7xl px-6 py-8 relative z-10">
                <div className="mb-8 flex items-center justify-between ux-enter">
                    <div>
                        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                        <p className="text-sm text-[hsl(var(--text-muted))] mt-1">Platform operasyon, guvenlik ve kapasite kontrol merkezi</p>
                    </div>
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-white/5 text-xs text-white/70">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        Canli veri (60s)
                    </div>
                </div>

                <div className="mb-6 inline-flex rounded-2xl border border-white/10 bg-white/5 p-2 gap-2 ux-enter-delayed">
                    <button onClick={() => setPanelMode('summary')} className={`px-4 py-2 rounded-xl text-sm transition-colors duration-150 ${panelMode === 'summary' ? 'bg-[hsl(var(--accent))]/20 text-[hsl(var(--accent))]' : 'text-white/60 hover:text-white'}`}>Ozet</button>
                    <button onClick={() => setPanelMode('operations')} className={`px-4 py-2 rounded-xl text-sm transition-colors duration-150 ${panelMode === 'operations' ? 'bg-[hsl(var(--accent))]/20 text-[hsl(var(--accent))]' : 'text-white/60 hover:text-white'}`}>Operasyon</button>
                    <button onClick={() => setPanelMode('risk')} className={`px-4 py-2 rounded-xl text-sm transition-colors duration-150 ${panelMode === 'risk' ? 'bg-[hsl(var(--accent))]/20 text-[hsl(var(--accent))]' : 'text-white/60 hover:text-white'}`}>Risk</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                    <button
                        onClick={handleEnableCrisisMode}
                        className="text-left rounded-2xl border border-red-500/30 bg-red-500/10 p-4 hover:bg-red-500/15 transition-colors duration-150"
                    >
                        <p className="text-[11px] uppercase tracking-wider text-red-200/80">Kriz Modu</p>
                        <p className="text-sm font-semibold text-red-100 mt-1">Tek tikla guvenlik kilidi</p>
                        <p className="text-xs text-red-100/70 mt-2">Yeni kayit kapat + zorunlu 2FA + global banner</p>
                    </button>

                    <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 p-4">
                        <p className="text-[11px] uppercase tracking-wider text-[hsl(var(--text-muted))]">Lisans Kapasite Tahmini</p>
                        <p className="text-sm font-semibold mt-1">
                            {licenseForecastItems[0]?.estimated_days_to_limit !== null && licenseForecastItems[0]?.estimated_days_to_limit !== undefined
                                ? `Bu hizla ${licenseForecastItems[0].estimated_days_to_limit} gunde limit dolabilir`
                                : 'Tahmin icin yeterli veri yok'}
                        </p>
                        <p className="text-xs text-[hsl(var(--text-muted))] mt-2">{licenseForecastItems[0]?.team_name || 'Takim verisi yok'}</p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 p-4">
                        <p className="text-[11px] uppercase tracking-wider text-[hsl(var(--text-muted))]">Planli Duyuru Simulasyonu</p>
                        <p className="text-sm font-semibold mt-1">
                            {announcementSim ? `${announcementSim.estimated_reach_users} kullanici gorecek` : 'Hesaplaniyor...'}
                        </p>
                        <p className="text-xs text-[hsl(var(--text-muted))] mt-2">
                            {announcementSim ? `${announcementSim.estimated_reach_teams} takim kapsami` : '---'}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 p-4">
                        <p className="text-[11px] uppercase tracking-wider text-[hsl(var(--text-muted))]">Admin Skor Karti</p>
                        <p className="text-xs mt-2">Cozulen security event: <span className="font-semibold">{scorecard?.resolved_security_events_week ?? 0}</span></p>
                        <p className="text-xs">Kapatilan risk: <span className="font-semibold">{scorecard?.mitigated_high_risk_events_week ?? 0}</span></p>
                        <p className="text-xs">Tamamlanan bulk islem: <span className="font-semibold">{scorecard?.completed_bulk_actions_week ?? 0}</span></p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-8">
                    <StatCard label="Toplam Kullanici" value={stats?.total_users ?? 0} subtext={`${stats?.active_users ?? 0} aktif`} />
                    <StatCard label="Yeni Kayit (7g)" value={stats?.new_users_last_7_days ?? 0} subtext="Yeni uye" />
                    <StatCard label="Toplam Takim" value={stats?.total_teams ?? 0} subtext="Aktif organizasyon" />
                    <StatCard label="Toplam Gorev" value={stats?.total_tasks ?? 0} subtext="Tum boardlar" />
                    <StatCard label="Aktif WS" value={stats?.active_ws_connections ?? 0} subtext="Anlik baglanti" />
                </div>

                <div className={`grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 ${panelMode === 'risk' ? 'hidden' : ''}`}>
                    <div className={`lg:col-span-2 rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 backdrop-blur-xl flex flex-col h-[620px] ux-enter ${savedGlowKey?.startsWith('prefs-') ? 'ux-success-glow' : ''}`}>
                        <div className="px-6 py-4 border-b border-white/10 flex-shrink-0">
                            <div className="flex flex-col gap-3">
                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                                    <div>
                                        <h2 className="text-base font-semibold">Kullanicilar</h2>
                                        <p className="text-xs text-[hsl(var(--text-muted))]">Premium tablo gorunumu: kolon, preset, sticky ve satir ici hizli duzenleme</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            placeholder="Kullanici ara..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full md:w-44 rounded-lg border border-white/15 bg-black/20 px-3 py-1.5 text-sm"
                                        />
                                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-white/15 bg-black/20 px-2 py-1.5 text-sm">
                                            <option value="">Tum Durumlar</option>
                                            <option value="active">Aktif</option>
                                            <option value="passive">Pasif</option>
                                        </select>
                                        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-lg border border-white/15 bg-black/20 px-2 py-1.5 text-sm">
                                            <option value="">Tum Roller</option>
                                            <option value="admin">Admin</option>
                                            <option value="user">User</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {TABLE_COLUMNS.map((col) => (
                                            <label key={col.key} className="inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg border border-white/10 bg-white/5">
                                                <input
                                                    type="checkbox"
                                                    checked={!tablePrefs.hidden_columns.includes(col.key)}
                                                    onChange={() => onToggleColumn(col.key)}
                                                />
                                                {col.label}
                                            </label>
                                        ))}
                                        <label className="inline-flex items-center gap-2 text-xs px-2 py-1 rounded-lg border border-white/10 bg-white/5">
                                            <input
                                                type="checkbox"
                                                checked={tablePrefs.sticky_first_column}
                                                onChange={() => updateLocalAndPersist({ sticky_first_column: !tablePrefs.sticky_first_column }, 'Sticky kolon ayari kaydedildi')}
                                            />
                                            Sticky ilk kolon
                                        </label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={presetName}
                                            onChange={(e) => setPresetName(e.target.value)}
                                            placeholder="Preset adi"
                                            className="w-32 rounded-lg border border-white/15 bg-black/20 px-2 py-1 text-xs"
                                        />
                                        <button onClick={onSavePreset} className="rounded-lg bg-[hsl(var(--accent))]/25 px-2.5 py-1 text-xs">Preset Kaydet</button>
                                        <span className="text-[11px] text-[hsl(var(--text-muted))]">{savingPrefs ? 'Kaydediliyor...' : 'Kayitli'}</span>
                                    </div>
                                </div>

                                {tablePrefs.saved_views.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {tablePrefs.saved_views.map((view) => (
                                            <div key={view.id} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs">
                                                <button onClick={() => onApplyPreset(view.id)} className={`${tablePrefs.active_view_id === view.id ? 'text-[hsl(var(--accent))]' : 'text-white/80'}`}>{view.name}</button>
                                                <button onClick={() => onDeletePreset(view.id)} className="text-[hsl(var(--danger))]">x</button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {selectedUsers.length > 0 && (
                                    <div className="rounded-lg border border-[hsl(var(--accent))]/30 bg-[hsl(var(--accent))]/10 p-2 px-3 flex items-center justify-between ux-enter-fast">
                                        <span className="text-xs">{selectedUsers.length} kullanici secildi</span>
                                        <div className="flex items-center gap-2">
                                            <select value={bulkAction || ''} onChange={(e) => setBulkAction(e.target.value)} className="rounded-md border border-white/10 bg-black/20 px-2 py-1 text-xs">
                                                <option value="" disabled>Islem sec</option>
                                                <option value="suspend">Askıya al</option>
                                                <option value="activate">Aktif et</option>
                                                <option value="role_admin">Rol: Admin</option>
                                                <option value="role_user">Rol: User</option>
                                                <option value="force_2fa">2FA zorunlu</option>
                                                <option value="send_reset_mail">Reset maili</option>
                                            </select>
                                            <button onClick={() => setBulkConfirmModalOpen(true)} disabled={!bulkAction} className="rounded-md bg-[hsl(var(--accent))]/25 px-3 py-1 text-xs disabled:opacity-50">Uygula</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div ref={usersTableScrollRef} className="overflow-x-auto flex-1">
                            <table className="w-full min-w-[980px] text-sm">
                                <thead className="sticky top-0 bg-black/30 backdrop-blur z-10 border-b border-white/10">
                                    <tr>
                                        <th className="px-4 py-3 text-left w-10">
                                            <input type="checkbox" checked={users.length > 0 && selectedUsers.length === users.length} onChange={toggleAllUsers} />
                                        </th>
                                        <th className={`px-4 py-3 text-left uppercase text-[10px] text-[hsl(var(--text-muted))] ${tablePrefs.sticky_first_column ? 'sticky left-0 bg-black/55 z-20' : ''}`}>Kullanici</th>
                                        {visibleColumns.map((col) => (
                                            <th key={col.key} className="px-4 py-3 text-left uppercase text-[10px] text-[hsl(var(--text-muted))]">{col.label}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {users.map((user) => {
                                        const isEditing = editingUserId === user.id && editDraft
                                        return (
                                            <tr key={user.id} className={`transition-colors duration-150 hover:bg-white/5 ${savedGlowKey === user.id ? 'ux-success-glow' : ''}`}>
                                                <td className="px-4 py-3">
                                                    <input type="checkbox" checked={selectedUsers.includes(user.id)} onChange={() => toggleUserSelection(user.id)} />
                                                </td>
                                                <td className={`px-4 py-3 ${tablePrefs.sticky_first_column ? 'sticky left-0 bg-black/45 z-10' : ''}`}>
                                                    {isEditing ? (
                                                        <div className="space-y-1">
                                                            <input value={editDraft.full_name} onChange={(e) => setEditDraft({ ...editDraft, full_name: e.target.value })} className="w-full rounded border border-white/15 bg-black/30 px-2 py-1 text-xs" />
                                                            <input value={editDraft.email} onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })} className="w-full rounded border border-white/15 bg-black/30 px-2 py-1 text-xs" />
                                                        </div>
                                                    ) : (
                                                        <Link href={`/admin/users/${user.id}`} className="block">
                                                            <div className="text-sm font-medium text-white">{user.full_name || 'Isimsiz'}</div>
                                                            <div className="text-xs text-[hsl(var(--text-muted))]">{user.email}</div>
                                                        </Link>
                                                    )}
                                                </td>

                                                {visibleColumns.some((x) => x.key === 'status') && (
                                                    <td className="px-4 py-3">
                                                        {isEditing ? (
                                                            <label className="inline-flex items-center gap-2 text-xs">
                                                                <input type="checkbox" checked={editDraft.is_active} onChange={(e) => setEditDraft({ ...editDraft, is_active: e.target.checked })} />
                                                                Aktif
                                                            </label>
                                                        ) : (
                                                            <span className={`rounded-full border px-2 py-0.5 text-[11px] ${user.is_active ? 'border-emerald-500/40 text-emerald-300' : 'border-red-500/40 text-red-300'}`}>{user.is_active ? 'Aktif' : 'Pasif'}</span>
                                                        )}
                                                    </td>
                                                )}

                                                {visibleColumns.some((x) => x.key === 'role') && (
                                                    <td className="px-4 py-3">
                                                        {isEditing ? (
                                                            <label className="inline-flex items-center gap-2 text-xs">
                                                                <input type="checkbox" checked={editDraft.is_superuser} onChange={(e) => setEditDraft({ ...editDraft, is_superuser: e.target.checked })} />
                                                                Admin
                                                            </label>
                                                        ) : (
                                                            <span className={`rounded-full border px-2 py-0.5 text-[11px] ${user.is_superuser ? 'border-[hsl(var(--accent))]/50 text-[hsl(var(--accent))]' : 'border-white/20 text-white/60'}`}>{user.is_superuser ? 'Admin' : 'User'}</span>
                                                        )}
                                                    </td>
                                                )}

                                                {visibleColumns.some((x) => x.key === 'security') && (
                                                    <td className="px-4 py-3">
                                                        {isEditing ? (
                                                            <label className="inline-flex items-center gap-2 text-xs">
                                                                <input type="checkbox" checked={editDraft.two_factor_required} onChange={(e) => setEditDraft({ ...editDraft, two_factor_required: e.target.checked })} />
                                                                2FA
                                                            </label>
                                                        ) : (
                                                            <span className={`rounded-full border px-2 py-0.5 text-[11px] ${user.two_factor_required ? 'border-amber-500/40 text-amber-300' : 'border-white/20 text-white/60'}`}>{user.two_factor_required ? '2FA On' : '2FA Off'}</span>
                                                        )}
                                                    </td>
                                                )}

                                                {visibleColumns.some((x) => x.key === 'actions') && (
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-2 justify-end">
                                                            {isEditing ? (
                                                                <>
                                                                    <button onClick={() => saveInlineEdit(user.id)} disabled={toggling === user.id} className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs">Kaydet</button>
                                                                    <button onClick={() => { setEditingUserId(null); setEditDraft(null) }} className="rounded-md bg-white/10 px-2.5 py-1 text-xs">Iptal</button>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <button onClick={() => startInlineEdit(user)} className="rounded-md bg-white/10 px-2.5 py-1 text-xs">Hizli Duzenle</button>
                                                                    <button onClick={() => setConfirmModal({ isOpen: true, userId: user.id, action: user.is_active ? 'suspend' : 'activate' })} className="rounded-md bg-red-500/20 px-2.5 py-1 text-xs">{user.is_active ? 'Askıya Al' : 'Aktif Et'}</button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>

                            {!loading && users.length === 0 && (
                                <div className="p-6">
                                    <EmptyActionCard
                                        title="Kullanici verisi yok"
                                        description="Filtreleri temizleyip tekrar deneyebilir veya yeni kullanici surecini ayarlayabilirsin."
                                        primaryText="Filtreleri Temizle"
                                        onPrimary={() => {
                                            setSearchQuery('')
                                            setStatusFilter('')
                                            setRoleFilter('')
                                        }}
                                        secondaryHref="/admin/settings"
                                        secondaryText="Ayarlar"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between text-xs">
                            <span className="text-[hsl(var(--text-muted))]">Toplam <span className="text-white font-medium">{userTotal}</span> kullanici</span>
                            <div className="flex items-center gap-2">
                                <button onClick={() => setUserPage((p) => Math.max(1, p - 1))} disabled={userPage === 1} className="rounded-lg bg-white/10 px-3 py-1.5 disabled:opacity-40">Onceki</button>
                                <span>{userPage} / {userTotalPages}</span>
                                <button onClick={() => setUserPage((p) => Math.min(userTotalPages, p + 1))} disabled={userPage >= userTotalPages} className="rounded-lg bg-white/10 px-3 py-1.5 disabled:opacity-40">Sonraki</button>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 backdrop-blur-xl flex flex-col h-[620px] ux-enter-delayed">
                        <div className="px-6 py-4 border-b border-white/10">
                            <h2 className="text-base font-semibold">Son Aktiviteler</h2>
                            <p className="text-xs text-[hsl(var(--text-muted))]">Sistem loglari</p>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            {logs.length === 0 ? (
                                <EmptyActionCard
                                    title="Aktivite yok"
                                    description="Henuz admin aktivitesi yok. Toplu islem veya guvenlik aksiyonu ile baslayabilirsin."
                                    primaryText="Risk Paneline Git"
                                    onPrimary={() => setPanelMode('risk')}
                                    secondaryHref="/admin/users"
                                    secondaryText="Kullanicilar"
                                />
                            ) : (
                                logs.map((log) => (
                                    <div key={log.id} className="rounded-xl border border-white/10 bg-white/5 p-3 ux-enter-fast">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-sm text-white/90 font-medium">{log.action}</p>
                                            <span className="text-[10px] text-[hsl(var(--text-muted))]">{new Date(log.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                        <p className="text-[11px] text-[hsl(var(--text-muted))] mt-1">{log.user_email || 'system'} {log.team_name ? `- ${log.team_name}` : ''}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <div className={`grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 ${panelMode === 'operations' ? 'hidden' : ''}`}>
                    <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 backdrop-blur-xl p-6 ux-enter">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="text-base font-semibold">Canli Sistem Sagligi</h2>
                                <p className="text-xs text-[hsl(var(--text-muted))]">DB, Redis, cache, guvenlik KPI</p>
                            </div>
                            <button onClick={handleRevokeAllSessions} className="rounded-lg bg-red-500/20 text-red-300 px-2.5 py-1 text-[11px] hover:bg-red-500/30 transition-colors duration-150">Tek Tikla Oturum Kapat</button>
                        </div>
                        <div className="space-y-3">
                            <HealthRow label="Database" status={health?.database.status ?? 'unknown'} latencyMs={health?.database.latency_ms ?? null} detail={health?.database.detail ?? null} />
                            <HealthRow label="Redis" status={health?.redis.status ?? 'unknown'} latencyMs={health?.redis.latency_ms ?? null} detail={health?.redis.detail ?? null} />
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3">
                            <MiniMetric label="Fail Login" value={String(securityOverview?.failed_logins_24h ?? 0)} />
                            <MiniMetric label="Blocked" value={String(securityOverview?.blocked_logins_24h ?? 0)} />
                            <MiniMetric label="Open Events" value={String(securityOverview?.unresolved_events ?? 0)} />
                            <MiniMetric label="High Risk" value={String(securityOverview?.high_severity_open_events ?? 0)} />
                        </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 backdrop-blur-xl p-6 ux-enter-delayed">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h2 className="text-base font-semibold">Risk Heatmap</h2>
                                <p className="text-xs text-[hsl(var(--text-muted))]">IP riski yogunluk izgarasi + saatlik timeline</p>
                            </div>
                        </div>

                        {riskHeatmap && riskHeatmap.days.length > 0 ? (
                            <>
                                <RiskHeatmapGrid days={riskHeatmap.days} maxScore={maxHeatScore} />
                                <div className="mt-4">
                                    <p className="text-xs text-[hsl(var(--text-muted))] mb-2">Saatlik Risk Timeline (son 24 saat)</p>
                                    <div className="grid grid-cols-12 gap-1.5 items-end h-20">
                                        {riskHeatmap.timeline.map((point, idx) => {
                                            const maxTimeline = Math.max(...riskHeatmap.timeline.map((x) => x.risk_score), 1)
                                            const h = Math.max(6, Math.round((point.risk_score / maxTimeline) * 100))
                                            return (
                                                <div key={`${point.hour_label}-${idx}`} className="group relative flex items-end">
                                                    <div className="w-full rounded-sm bg-gradient-to-t from-[hsl(var(--accent))]/80 to-[hsl(var(--accent))]/30 transition-all duration-150" style={{ height: `${h}%` }} />
                                                    <div className="absolute bottom-full mb-1 hidden group-hover:block text-[10px] bg-black/80 border border-white/20 px-1.5 py-1 rounded">
                                                        {point.hour_label} - risk {point.risk_score} - event {point.event_count}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <EmptyActionCard
                                title="Heatmap verisi yok"
                                description="Henuz risk olayi birikmedi. Guvenlik politikasini aktiflestirip izlemeye baslayabilirsin."
                                primaryText="Ilk Guvenlik Kuralini Ac"
                                secondaryHref="/admin/settings"
                                secondaryText="Guvenlik Ayarlari"
                            />
                        )}

                        <div className="mt-4">
                            <p className="text-xs text-[hsl(var(--text-muted))] mb-2">Top Riskli IP</p>
                            <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                                {ipRiskItems.length === 0 ? (
                                    <p className="text-xs text-[hsl(var(--text-muted))]">Riskli IP kaydi yok.</p>
                                ) : (
                                    ipRiskItems.slice(0, 6).map((ip) => (
                                        <div key={ip.ip_address} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs">
                                            <span>{ip.ip_address}</span>
                                            <span className="text-amber-300">Risk {ip.risk_score}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="mt-4 space-y-2 max-h-36 overflow-y-auto pr-1">
                            {securityEvents.length === 0 ? (
                                <EmptyActionCard
                                    title="Acik guvenlik olayi yok"
                                    description="Harika durumda. Test amacli guvenlik denetimi calistirabilir veya kural setini sertlestirebilirsin."
                                    primaryText="Guvenlik Ayarlarina Git"
                                    secondaryHref="/admin/settings"
                                    secondaryText="Ayarlar"
                                />
                            ) : (
                                securityEvents.map((event) => (
                                    <div key={event.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <p className="text-sm font-medium">{event.event_type}</p>
                                                <p className="text-[11px] text-[hsl(var(--text-muted))]">{event.email || 'unknown'} - {event.ip_address || 'no-ip'}</p>
                                            </div>
                                            <button
                                                onClick={() => handleResolveSecurityEvent(event.id)}
                                                disabled={resolvingSecurityEventId === event.id}
                                                className="rounded-lg bg-emerald-500/20 text-emerald-300 px-2.5 py-1 text-[11px] disabled:opacity-50"
                                            >
                                                {resolvingSecurityEventId === event.id ? 'Cozuluyor...' : 'Cozuldu'}
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 backdrop-blur-xl p-6 mb-8 ux-enter">
                    <h2 className="text-base font-semibold">Takim ve Lisans Kontrolu</h2>
                    <p className="text-xs text-[hsl(var(--text-muted))] mb-4">Kapasite, module ve tahmin gorunumu</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
                        <MiniMetric label="Tahmini Dolum" value={licenseForecastItems[0]?.estimated_days_to_limit ? `${licenseForecastItems[0].estimated_days_to_limit} gun` : 'n/a'} />
                        <MiniMetric label="Duyuru Simulasyon" value={announcementSim ? `${announcementSim.estimated_reach_users} user` : 'n/a'} />
                        <MiniMetric label="Haftalik Cozulen" value={String(scorecard?.resolved_security_events_week ?? 0)} />
                        <MiniMetric label="Bulk Islem" value={String(scorecard?.completed_bulk_actions_week ?? 0)} />
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                        {teamLicenseItems.length === 0 ? (
                            <EmptyActionCard
                                title="Takim verisi yok"
                                description="Yeni bir takim olusturarak lisans kapasite izlemeye baslayabilirsin."
                                primaryText="Ilk Duyuruyu Planla"
                                secondaryHref="/admin/settings"
                                secondaryText="Duyuru Planlayici"
                            />
                        ) : (
                            teamLicenseItems.map((item) => (
                                <div key={item.team_id} className="rounded-xl border border-white/10 bg-white/5 p-3 ux-enter-fast">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium">{item.team_name}</p>
                                        <span className="text-xs text-[hsl(var(--text-muted))]">{item.member_count}/{item.member_limit}</span>
                                    </div>
                                    <p className="text-[11px] text-[hsl(var(--text-muted))] mt-1">Doluluk %{item.member_fill_ratio} - Modul: {item.modules.join(', ') || 'none'}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            <div className="fixed right-0 top-16 z-40">
                <div className={`relative w-[250px] rounded-l-2xl border border-white/10 bg-black/85 p-3 shadow-2xl transition-transform duration-200 ${quickActionsOpen ? 'translate-x-0' : 'translate-x-[calc(100%-2rem)]'}`}>
                    <button
                        onClick={() => setQuickActionsOpen((prev) => !prev)}
                        className="absolute left-0 top-6 -translate-x-full h-14 w-8 rounded-l-xl border border-r-0 border-white/10 bg-[#131323] text-white/80"
                        aria-label="Hizli aksiyon panelini ac kapa"
                    >
                        <svg className={`mx-auto h-4 w-4 transition-transform duration-200 ${quickActionsOpen ? 'rotate-180' : 'rotate-0'}`} fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                        </svg>
                    </button>
                    <p className="text-[10px] uppercase tracking-wider text-white/40 mb-2">Hizli Aksiyon</p>
                    <div className="space-y-2">
                        <button onClick={handleRevokeAllSessions} className="w-full text-left rounded-lg px-3 py-2 text-xs bg-red-500/20 text-red-300">Tum oturumlari kapat</button>
                        <Link href="/admin/settings" className="block rounded-lg px-3 py-2 text-xs bg-white/10 text-white/80">Ayarlar</Link>
                        <Link href="/admin/users" className="block rounded-lg px-3 py-2 text-xs bg-white/10 text-white/80">Kullanici islemleri</Link>
                        <button onClick={() => setPanelMode('risk')} className="w-full text-left rounded-lg px-3 py-2 text-xs bg-amber-500/20 text-amber-300">Risk paneli</button>
                    </div>
                </div>
            </div>

            {confirmModal?.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="rounded-2xl border border-white/10 bg-[#09090b] p-6 w-full max-w-sm">
                        <h3 className="text-lg font-semibold mb-2">Onay gerekiyor</h3>
                        <p className="text-sm text-[hsl(var(--text-muted))] mb-6">Bu islemi uygulamak istedigine emin misin?</p>
                        <div className="flex items-center justify-end gap-3">
                            <button onClick={() => setConfirmModal(null)} className="px-4 py-2 rounded-lg text-sm bg-white/10">Iptal</button>
                            <button onClick={handleAction} disabled={toggling === confirmModal.userId} className="px-4 py-2 rounded-lg text-sm bg-red-500/25 text-red-200">Onayla</button>
                        </div>
                    </div>
                </div>
            )}

            {bulkConfirmModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="rounded-2xl border border-white/10 bg-[#09090b] p-6 w-full max-w-sm">
                        <h3 className="text-lg font-semibold mb-2">Toplu islem onayi</h3>
                        <p className="text-sm text-[hsl(var(--text-muted))] mb-6">Secilen {selectedUsers.length} kullanici icin toplu aksiyon uygulanacak.</p>
                        <div className="flex items-center justify-end gap-3">
                            <button onClick={() => setBulkConfirmModalOpen(false)} className="px-4 py-2 rounded-lg text-sm bg-white/10">Iptal</button>
                            <button onClick={handleBulkAction} className="px-4 py-2 rounded-lg text-sm bg-[hsl(var(--accent))]/30">Onayla</button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}

function StatCard({ label, value, subtext }: { label: string; value: number; subtext?: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-[hsl(var(--surface-2))]/80 p-5 ux-enter-fast">
            <p className="text-xs text-[hsl(var(--text-muted))] mb-1">{label}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            {subtext ? <p className="text-[11px] text-[hsl(var(--text-muted))] mt-2">{subtext}</p> : null}
        </div>
    )
}

function MiniMetric({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-[10px] uppercase tracking-wider text-[hsl(var(--text-muted))]">{label}</p>
            <p className="text-sm font-semibold mt-1">{value}</p>
        </div>
    )
}

function HealthRow({ label, status, latencyMs, detail }: { label: string; status: string; latencyMs: number | null; detail: string | null }) {
    const ok = status === 'healthy'
    return (
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{label}</p>
                <span className={`text-[11px] px-2 py-0.5 rounded-full ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'}`}>{status}</span>
            </div>
            <p className="text-[11px] text-[hsl(var(--text-muted))] mt-1">{latencyMs !== null ? `${latencyMs} ms` : 'latency yok'}</p>
            {!ok && detail ? <p className="text-[10px] text-red-300/80 mt-1">{detail}</p> : null}
        </div>
    )
}

function EmptyActionCard({ title, description, primaryText, onPrimary, secondaryHref, secondaryText }: {
    title: string
    description: string
    primaryText: string
    onPrimary?: () => void
    secondaryHref?: string
    secondaryText?: string
}) {
    return (
        <div className="rounded-xl border border-dashed border-white/20 bg-white/5 p-4">
            <p className="text-sm font-semibold text-white mb-1">{title}</p>
            <p className="text-xs text-[hsl(var(--text-muted))] mb-3">{description}</p>
            <div className="flex items-center gap-2">
                <button onClick={onPrimary} className="rounded-lg bg-[hsl(var(--accent))]/25 px-3 py-1.5 text-xs">{primaryText}</button>
                {secondaryHref && secondaryText ? <Link href={secondaryHref} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs">{secondaryText}</Link> : null}
            </div>
        </div>
    )
}

function RiskHeatmapGrid({ days, maxScore }: { days: AdminRiskHeatmapResponse['days']; maxScore: number }) {
    return (
        <div className="space-y-2">
            {days.map((row) => (
                <div key={row.day_key} className="grid grid-cols-[48px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                    <span className="text-[10px] text-[hsl(var(--text-muted))]">{row.day_label}</span>
                    {row.hourly_scores.map((score, idx) => {
                        const normalized = maxScore > 0 ? score / maxScore : 0
                        const alpha = Math.min(0.95, Math.max(0.08, normalized))
                        return (
                            <div
                                key={`${row.day_key}-${idx}`}
                                title={`Saat ${String(idx).padStart(2, '0')}:00 · Risk ${score} · Event ${row.hourly_events[idx]}`}
                                className="h-4 rounded-sm border border-white/10"
                                style={{ backgroundColor: `rgba(245, 158, 11, ${alpha})` }}
                            />
                        )
                    })}
                </div>
            ))}
        </div>
    )
}
