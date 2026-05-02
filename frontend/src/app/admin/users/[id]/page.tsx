'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useAdminStore } from '@/stores/admin-store'
import { adminApi, type AdminLogItem } from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'
import Link from 'next/link'

interface UserDetailData {
    user: {
        id: string;
        email: string;
        full_name: string;
        is_active: boolean;
        is_superuser: boolean;
        created_at: string;
        team_count: number;
    };
    created_tasks_count: number;
    last_login_at: string | null;
    teams: any[];
    activities: AdminLogItem[];
    total_points: number;
    total_badges: number;
    badges: {
        id: string;
        badge_type: string;
        points: number;
        awarded_at: string;
        team_name?: string;
    }[];
}

const AVAILABLE_BADGES = [
    { id: 'top_performer', name: 'Ayın Elemanı', defaultPoints: 500, emoji: '🌟' },
    { id: 'team_player', name: 'Takım Oyuncusu', defaultPoints: 300, emoji: '🤝' },
    { id: 'speed_solver', name: 'Hızlı Çözücü', defaultPoints: 200, emoji: '⚡' },
    { id: 'consistent', name: 'Tutarlı Performans', defaultPoints: 400, emoji: '🎯' },
    { id: 'innovator', name: 'Yenilikçi', defaultPoints: 250, emoji: '💡' },
    { id: 'mentor', name: 'Mentor', defaultPoints: 350, emoji: '🏅' },
    { id: 'streak_7', name: '7 Günlük Seri', defaultPoints: 150, emoji: '🔥' },
    { id: 'perfect_week', name: 'Mükemmel Hafta', defaultPoints: 600, emoji: '💎' },
]

export default function AdminUserDetailPage() {
    const router = useRouter()
    const params = useParams()
    const userId = params?.id as string
    
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()
    const [data, setData] = useState<UserDetailData | null>(null)
    const [loading, setLoading] = useState(true)
    const [toggling, setToggling] = useState(false)
    const [confirmModal, setConfirmModal] = useState<{ action: 'suspend' | 'activate' | 'make_admin' | 'remove_admin' } | null>(null)

    const [awardModal, setAwardModal] = useState(false)
    const [awarding, setAwarding] = useState(false)
    const [awardForm, setAwardForm] = useState({
        team_id: '',
        badge_type: 'top_performer',
        points: 500,
        reason: ''
    })

    const fetchUserDetail = useCallback(async () => {
        if (!adminToken || !userId) return
        try {
            const detail = await adminApi.getUserDetail(adminToken, userId)
            setData(detail)
        } catch (err) {
            console.error('User detail fetch failed:', err)
            useToastStore.getState().showToast('Kullanıcı bilgileri alınamadı.', 'error')
            router.push('/admin/dashboard')
        } finally {
            setLoading(false)
        }
    }, [adminToken, userId, router])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchUserDetail()
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchUserDetail])

    const handleAction = async () => {
        if (!adminToken || !confirmModal || !data) return;
        const { action } = confirmModal;
        setToggling(true);
        
        let updateData: { is_active?: boolean, is_superuser?: boolean } = {};
        if (action === 'suspend') updateData.is_active = false;
        else if (action === 'activate') updateData.is_active = true;
        else if (action === 'make_admin') updateData.is_superuser = true;
        else if (action === 'remove_admin') updateData.is_superuser = false;

        try {
            const updated = await adminApi.updateUser(adminToken, userId, updateData);
            setData(prev => prev ? {
                ...prev,
                user: { ...prev.user, is_active: updated.is_active, is_superuser: updated.is_superuser }
            } : null);
            useToastStore.getState().showToast('Kullanıcı başarıyla güncellendi.', 'success');
        } catch (err: any) {
            useToastStore.getState().showToast(err.response?.data?.detail || 'İşlem başarısız', 'error');
        } finally {
            setToggling(false);
            setConfirmModal(null);
        }
    }

    const handleAwardBadge = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!adminToken || !userId) return
        if (!awardForm.team_id) {
            useToastStore.getState().showToast('Lütfen bir takım seçin.', 'error')
            return
        }

        setAwarding(true)
        try {
            await adminApi.awardBadgeToUser(adminToken, userId, awardForm)
            useToastStore.getState().showToast('Rozet başarıyla verildi!', 'success')
            setAwardModal(false)
            fetchUserDetail() // Refresh data
        } catch (err: any) {
            useToastStore.getState().showToast(err.response?.data?.detail || 'Rozet verilemedi', 'error')
        } finally {
            setAwarding(false)
        }
    }

    const handleBadgeSelect = (badgeId: string) => {
        const badge = AVAILABLE_BADGES.find(b => b.id === badgeId)
        if (badge) {
            setAwardForm(prev => ({ ...prev, badge_type: badgeId, points: badge.defaultPoints }))
        }
    }

    if (!_hasHydrated || !isAdminAuthenticated || loading) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-[#09090b]">
                <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin" />
            </main>
        )
    }

    if (!data) return null;

    const { user, teams, activities } = data;

    return (
        <main className="min-h-[calc(100vh-3.5rem)] bg-[#09090b] relative pb-12">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="mx-auto max-w-5xl px-6 py-8 relative z-10">
                {/* Back Link */}
                <Link href="/admin/dashboard" className="inline-flex items-center gap-2 text-sm text-white/40 hover:text-white transition-colors mb-8">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                    </svg>
                    Dashboard'a Dön
                </Link>

                {/* Profile Header Card */}
                <div className="rounded-2xl border border-white/[0.06] bg-gradient-to-br from-white/[0.02] to-transparent backdrop-blur-xl p-8 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="flex items-center gap-6">
                        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-white/[0.08] flex items-center justify-center text-3xl font-bold text-violet-300 flex-shrink-0">
                            {user.full_name?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-white mb-2">{user.full_name || 'İsimsiz Kullanıcı'}</h1>
                            <p className="text-white/60 mb-3">{user.email}</p>
                            <div className="flex items-center gap-3">
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                                    user.is_active 
                                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                        : 'bg-red-500/10 text-red-400 border border-red-500/20'
                                }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-emerald-400' : 'bg-red-400'}`} />
                                    {user.is_active ? 'Aktif Hesap' : 'Askıya Alınmış'}
                                </span>
                                {user.is_superuser && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                                        </svg>
                                        Süper Yönetici
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-3 min-w-[200px]">
                        <button
                            onClick={() => setConfirmModal({ action: user.is_active ? 'suspend' : 'activate' })}
                            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                                user.is_active 
                                    ? 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20' 
                                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                            }`}
                        >
                            {user.is_active ? 'Hesabı Askıya Al' : 'Hesabı Aktif Et'}
                        </button>
                        <button
                            onClick={() => setConfirmModal({ action: user.is_superuser ? 'remove_admin' : 'make_admin' })}
                            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                                user.is_superuser 
                                    ? 'bg-orange-500/10 text-orange-400 border-orange-500/20 hover:bg-orange-500/20' 
                                    : 'bg-violet-500/10 text-violet-400 border-violet-500/20 hover:bg-violet-500/20'
                            }`}
                        >
                            {user.is_superuser ? 'Yönetici Yetkisini Al' : 'Yönetici Yap'}
                        </button>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-5 flex flex-col">
                        <span className="text-white/40 text-xs font-medium uppercase tracking-wider mb-2">Kayıt Tarihi</span>
                        <span className="text-white text-lg font-semibold">
                            {user.created_at ? new Date(user.created_at).toLocaleDateString('tr-TR') : 'Bilinmiyor'}
                        </span>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-5 flex flex-col">
                        <span className="text-white/40 text-xs font-medium uppercase tracking-wider mb-2">Son Giriş</span>
                        <span className="text-white text-lg font-semibold">
                            {data.last_login_at ? new Date(data.last_login_at).toLocaleDateString('tr-TR') : 'Bilinmiyor'}
                        </span>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-5 flex flex-col">
                        <span className="text-white/40 text-xs font-medium uppercase tracking-wider mb-2">Oluşturduğu Görevler</span>
                        <span className="text-white text-lg font-semibold">
                            {data.created_tasks_count}
                        </span>
                    </div>
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-5 flex flex-col">
                        <span className="text-white/40 text-xs font-medium uppercase tracking-wider mb-2">Aktif Takımlar</span>
                        <span className="text-white text-lg font-semibold">
                            {user.team_count}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Teams Section */}
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                        <h2 className="text-lg font-semibold text-white mb-4">Dahil Olduğu Takımlar</h2>
                        <div className="space-y-4">
                            {teams.length > 0 ? (
                                teams.map((team: any) => (
                                    <div key={team.id} className="p-4 rounded-xl border border-white/[0.04] bg-white/[0.02] flex items-center justify-between hover:bg-white/[0.04] transition-colors">
                                        <div>
                                            <h3 className="font-medium text-white/90">{team.name}</h3>
                                            <div className="flex flex-col gap-1 mt-1">
                                                <p className="text-xs text-white/40">Sahibi: {team.owner?.full_name || team.owner?.email || 'Bilinmiyor'}</p>
                                                <p className="text-xs text-violet-400 font-medium">
                                                    Takım Rolü: <span className="capitalize">{team.role === 'owner' ? 'Sahibi' : team.role === 'admin' ? 'Yönetici' : 'Üye'}</span>
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 text-sm">
                                            <div className="flex flex-col items-center">
                                                <span className="text-white/60 text-xs">Üye</span>
                                                <span className="font-medium text-white/90">{team.member_count}</span>
                                            </div>
                                            <div className="flex flex-col items-center">
                                                <span className="text-white/60 text-xs">Görev</span>
                                                <span className="font-medium text-white/90">{team.task_count}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-8 text-sm text-white/30 border border-dashed border-white/[0.05] rounded-xl">
                                    Herhangi bir takıma üye değil.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Activities Section */}
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6">
                        <h2 className="text-lg font-semibold text-white mb-4">Son Aktiviteler (30 Gün)</h2>
                        <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {activities.length > 0 ? (
                                activities.map((log: AdminLogItem) => (
                                    <div key={log.id} className="flex gap-3 relative group">
                                        <div className="absolute top-8 bottom-[-16px] left-[11px] w-px bg-white/[0.05] group-last:hidden" />
                                        <div className="relative mt-1">
                                            <div className="w-6 h-6 rounded-full bg-white/[0.05] border border-white/[0.1] flex items-center justify-center flex-shrink-0">
                                                <svg className="w-3 h-3 text-white/40" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                                                </svg>
                                            </div>
                                        </div>
                                        <div className="flex-1 bg-white/[0.02] rounded-xl border border-white/[0.04] p-3">
                                            <div className="flex items-start justify-between gap-2 mb-1">
                                                <p className="text-sm text-white/90 font-medium leading-snug">{log.action}</p>
                                                <span className="text-[10px] text-white/30 whitespace-nowrap bg-white/[0.03] px-2 py-0.5 rounded-md">
                                                    {new Date(log.created_at).toLocaleDateString('tr-TR')} {new Date(log.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            {log.team_name && (
                                                <div className="mt-1 flex items-center gap-1 text-xs text-white/40">
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" /></svg>
                                                    <span>{log.team_name}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-8 text-sm text-white/30 border border-dashed border-white/[0.05] rounded-xl">
                                    Son 30 güne ait aktivite bulunmuyor.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Rewards & Badges Section */}
                    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-6 lg:col-span-2">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h2 className="text-lg font-semibold text-white">Ödüller ve Başarılar</h2>
                                <p className="text-sm text-white/50 mt-1">
                                    Toplam <span className="text-amber-400 font-semibold">{data.total_points}</span> Puan, <span className="text-emerald-400 font-semibold">{data.total_badges}</span> Rozet
                                </p>
                            </div>
                            <button
                                onClick={() => setAwardModal(true)}
                                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 border border-amber-500/30 text-amber-400 rounded-xl text-sm font-medium transition-all"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                                </svg>
                                Rozet/Puan Ver
                            </button>
                        </div>

                        {data.badges.length > 0 ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {data.badges.map((badge) => {
                                    const badgeDef = AVAILABLE_BADGES.find(b => b.id === badge.badge_type)
                                    return (
                                        <div key={badge.id} className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex flex-col items-center text-center hover:bg-white/[0.04] transition-colors relative group">
                                            <div className="text-3xl mb-2">{badgeDef?.emoji || '🏅'}</div>
                                            <h4 className="text-sm font-semibold text-white mb-1">
                                                {badgeDef?.name || badge.badge_type}
                                            </h4>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <span className="text-xs font-medium text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-md">+{badge.points} XP</span>
                                            </div>
                                            {badge.team_name && (
                                                <p className="text-[10px] text-white/40 mt-2 truncate max-w-full px-2" title={badge.team_name}>
                                                    {badge.team_name}
                                                </p>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-12 text-sm text-white/30 border border-dashed border-white/[0.05] rounded-xl bg-white/[0.01]">
                                Kullanıcının henüz bir rozeti bulunmuyor.
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Confirmation Modal */}
            {confirmModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-[#09090b] border border-white/[0.06] rounded-2xl p-6 w-full max-w-sm shadow-2xl relative">
                        <h3 className="text-lg font-semibold text-white mb-2">Onay Gerekiyor</h3>
                        <p className="text-sm text-white/60 mb-6">
                            {confirmModal.action === 'suspend' && 'Bu kullanıcıyı askıya almak istediğinize emin misiniz? Kullanıcı sisteme giriş yapamayacak.'}
                            {confirmModal.action === 'activate' && 'Bu kullanıcıyı aktif etmek istediğinize emin misiniz?'}
                            {confirmModal.action === 'make_admin' && 'Bu kullanıcıya süper yönetici (admin) yetkisi vermek istediğinize emin misiniz?'}
                            {confirmModal.action === 'remove_admin' && 'Bu kullanıcının süper yönetici yetkisini almak istediğinize emin misiniz?'}
                        </p>
                        <div className="flex items-center justify-end gap-3">
                            <button
                                onClick={() => setConfirmModal(null)}
                                disabled={toggling}
                                className="px-4 py-2 rounded-lg text-sm font-medium bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition-colors"
                            >
                                İptal
                            </button>
                            <button
                                onClick={handleAction}
                                disabled={toggling}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                                    ['suspend', 'remove_admin'].includes(confirmModal.action) 
                                        ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' 
                                        : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                                }`}
                            >
                                {toggling && (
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

            {/* Award Badge Modal */}
            {awardModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-[#09090b] border border-white/[0.06] rounded-2xl p-6 w-full max-w-md shadow-2xl relative">
                        <h3 className="text-xl font-semibold text-white mb-1">Yeni Rozet Ver</h3>
                        <p className="text-sm text-white/50 mb-6">Kullanıcıya özel bir başarı rozeti veya puan tanımlayın.</p>
                        
                        <form onSubmit={handleAwardBadge} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-white/80 mb-1.5">İlgili Takım *</label>
                                <select 
                                    required
                                    value={awardForm.team_id}
                                    onChange={(e) => setAwardForm(prev => ({ ...prev, team_id: e.target.value }))}
                                    className="w-full bg-white/[0.03] border border-white/[0.1] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors"
                                >
                                    <option value="" disabled className="bg-[#09090b]">Takım Seçin</option>
                                    {teams.map(t => (
                                        <option key={t.id} value={t.id} className="bg-[#09090b]">{t.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-white/80 mb-1.5">Rozet Tipi *</label>
                                <select 
                                    required
                                    value={awardForm.badge_type}
                                    onChange={(e) => handleBadgeSelect(e.target.value)}
                                    className="w-full bg-white/[0.03] border border-white/[0.1] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors"
                                >
                                    {AVAILABLE_BADGES.map(b => (
                                        <option key={b.id} value={b.id} className="bg-[#09090b]">{b.emoji} {b.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-white/80 mb-1.5">Puan Miktarı</label>
                                <input 
                                    type="number" 
                                    required
                                    value={awardForm.points}
                                    onChange={(e) => setAwardForm(prev => ({ ...prev, points: parseInt(e.target.value) || 0 }))}
                                    className="w-full bg-white/[0.03] border border-white/[0.1] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-white/80 mb-1.5">Açıklama / Neden (Opsiyonel)</label>
                                <textarea 
                                    value={awardForm.reason}
                                    onChange={(e) => setAwardForm(prev => ({ ...prev, reason: e.target.value }))}
                                    placeholder="Admin tarafından özel olarak verildi..."
                                    className="w-full bg-white/[0.03] border border-white/[0.1] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500 transition-colors min-h-[80px]"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06] mt-6">
                                <button
                                    type="button"
                                    onClick={() => setAwardModal(false)}
                                    disabled={awarding}
                                    className="px-4 py-2 rounded-lg text-sm font-medium bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    type="submit"
                                    disabled={awarding || !awardForm.team_id}
                                    className="px-5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white disabled:opacity-50"
                                >
                                    {awarding ? 'Veriliyor...' : 'Rozeti Ver'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </main>
    )
}
