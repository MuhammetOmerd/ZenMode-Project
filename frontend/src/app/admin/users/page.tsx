'use client'

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminStore } from '@/stores/admin-store'
import { adminApi, AdminUserListResponse } from '@/lib/api'
import { useToastStore } from '@/stores/toast-store'
import { Users, Search, Filter, Loader2, AlertTriangle, UserCog, ShieldIcon, UserX, UserCheck } from 'lucide-react'
import Link from 'next/link'

export default function AdminUsersPage() {
    const router = useRouter()
    const { isAdminAuthenticated, _hasHydrated, adminToken } = useAdminStore()
    
    const [data, setData] = useState<AdminUserListResponse | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    
    // Filters and Pagination
    const [page, setPage] = useState(1)
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>('all')
    const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all')
    const usersTableScrollRef = useRef<HTMLDivElement | null>(null)

    const fetchUsers = useCallback(async () => {
        if (!adminToken) return
        setLoading(true)
        try {
            const res = await adminApi.users(adminToken, {
                page,
                size: 20,
                search: search.trim() || undefined,
                status_filter: statusFilter !== 'all' ? statusFilter : undefined,
                role_filter: roleFilter !== 'all' ? roleFilter : undefined
            })
            setData(res)
            setError(null)
        } catch (err: any) {
            console.error('Users fetch error:', err)
            setError(err.response?.data?.detail || 'Kullanıcılar yüklenirken hata oluştu.')
            useToastStore.getState().showToast('Kullanıcı listesi alınamadı.', 'error')
        } finally {
            setLoading(false)
        }
    }, [adminToken, page, search, statusFilter, roleFilter])

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            router.replace('/admin/login')
            return
        }
        if (_hasHydrated && isAdminAuthenticated) {
            fetchUsers()
        }
    }, [_hasHydrated, isAdminAuthenticated, router, fetchUsers])

    // Debounce search effect (Wait 500ms after user stops typing)
    useEffect(() => {
        const timer = setTimeout(() => {
            if (_hasHydrated && isAdminAuthenticated) {
                setPage(1)
                fetchUsers()
            }
        }, 500)
        return () => clearTimeout(timer)
    }, [search])

    useEffect(() => {
        if (usersTableScrollRef.current) {
            usersTableScrollRef.current.scrollLeft = 0
        }
    }, [data?.items])

    const handleFilterChange = (type: 'status' | 'role', val: string) => {
        if (type === 'status') setStatusFilter(val as any)
        if (type === 'role') setRoleFilter(val as any)
        setPage(1)
    }

    if (!_hasHydrated) return null

    return (
        <div className="flex flex-col flex-1">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-white mb-2 flex items-center gap-2">
                    <Users size={24} className="text-violet-400" /> Kullanıcı Yönetimi
                </h1>
                <p className="text-slate-400">Sistemdeki tüm kullanıcıları görüntüleyin, arayın ve filtreleyin.</p>
            </div>

            {/* Filters Bar */}
            <div className="bg-[#0f172a] p-4 rounded-t-2xl border border-b-0 border-slate-800 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-96">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={16} className="text-slate-500" />
                    </div>
                    <input
                        type="text"
                        placeholder="İsim veya E-posta ara..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 bg-[#1e293b] border border-slate-700 rounded-xl text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/50 transition-shadow"
                    />
                </div>
                <div className="flex w-full md:w-auto items-center gap-3">
                    <div className="flex items-center gap-2 bg-[#1e293b] p-1 rounded-lg border border-slate-700">
                        <Filter size={14} className="text-slate-500 ml-2" />
                        <select 
                            value={statusFilter} 
                            onChange={(e) => handleFilterChange('status', e.target.value)}
                            className="bg-transparent border-none text-sm text-slate-300 focus:outline-none focus:ring-0 py-1.5 cursor-pointer"
                        >
                            <option value="all">Tüm Durumlar</option>
                            <option value="active">Sadece Aktif</option>
                            <option value="passive">Sadece Askıda</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2 bg-[#1e293b] p-1 rounded-lg border border-slate-700">
                        <ShieldIcon size={14} className="text-slate-500 ml-2" />
                        <select 
                            value={roleFilter} 
                            onChange={(e) => handleFilterChange('role', e.target.value)}
                            className="bg-transparent border-none text-sm text-slate-300 focus:outline-none focus:ring-0 py-1.5 cursor-pointer"
                        >
                            <option value="all">Tüm Roller</option>
                            <option value="admin">Sadece Adminler</option>
                            <option value="user">Sadece Kullanıcılar</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Table Area */}
            <div className="bg-[#0f172a] rounded-b-2xl border border-slate-800 flex flex-col flex-1 overflow-hidden relative min-h-[400px]">
                {loading && (
                    <div className="absolute inset-0 bg-[#0f172a]/60 backdrop-blur-sm z-10 flex flex-col items-center justify-center">
                        <Loader2 size={32} className="animate-spin text-violet-500 mb-4" />
                        <span className="text-sm font-medium text-slate-300">Kullanıcılar yükleniyor...</span>
                    </div>
                )}
                
                {error && !loading && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-8 text-center bg-[#0B1120]">
                        <AlertTriangle size={32} className="text-red-500 mb-3" />
                        <h3 className="text-lg font-semibold text-white mb-2">Hata Oluştu</h3>
                        <p className="text-slate-400 text-sm max-w-sm">{error}</p>
                    </div>
                )}

                <div ref={usersTableScrollRef} dir="ltr" className="overflow-x-auto flex-1">
                    <table className="w-full min-w-[920px] text-left text-sm whitespace-nowrap">
                        <thead className="bg-[#1e293b] sticky top-0 z-0">
                            <tr>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Kullanıcı</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Durum</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Rol</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300 text-center">Takım Sayısı</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Kayıt Tarihi</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300 text-right">İşlem</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {data?.items.map((user) => (
                                <tr key={user.id} className="hover:bg-slate-800/30 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-violet-500/10 flex items-center justify-center text-violet-300 font-bold flex-shrink-0">
                                                {user.full_name?.charAt(0)?.toUpperCase() || '?'}
                                            </div>
                                            <div>
                                                <p className="text-slate-200 font-medium">{user.full_name || 'İsimsiz Kullanıcı'}</p>
                                                <p className="text-[12px] text-slate-500">{user.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {user.is_active ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                                <UserCheck size={14} /> Aktif
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold bg-red-500/10 text-red-500 border border-red-500/20">
                                                <UserX size={14} /> Askıda
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        {user.is_superuser ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold bg-violet-500/10 text-violet-400 border border-violet-500/20">
                                                <ShieldIcon size={14} /> Admin
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
                                                <UserCog size={14} /> Kullanıcı
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <div className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-lg bg-[#1e293b] border border-slate-700 text-slate-300 font-medium">
                                            {user.team_count}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-slate-400 text-sm">
                                        {user.created_at ? new Date(user.created_at).toLocaleDateString('tr-TR') : '-'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <Link 
                                            href={`/admin/users/${user.id}`}
                                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-violet-500/10 text-violet-400 text-sm font-medium hover:bg-violet-500/20 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                                        >
                                            Detaylar
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                            
                            {!loading && data?.items.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                                        Arama kriterlerine uygun kullanıcı bulunamadı.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {data && data.total > 0 && (
                    <div className="px-6 py-4 border-t border-slate-800 bg-[#1e293b] flex items-center justify-between mt-auto">
                        <span className="text-sm text-slate-400">
                            Toplam <span className="font-medium text-white">{data.total}</span> kullanıcıdan 
                            <span className="font-medium text-white ml-1">{(page - 1) * data.size + 1}</span> - 
                            <span className="font-medium text-white ml-1">{Math.min(page * data.size, data.total)}</span> arası gösteriliyor.
                        </span>
                        <div className="flex gap-2">
                            <button 
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-sm font-medium hover:bg-slate-700 disabled:opacity-50 transition-colors"
                            >
                                Önceki
                            </button>
                            <button 
                                onClick={() => setPage(p => p + 1)}
                                disabled={page * data.size >= data.total}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-sm font-medium hover:bg-slate-700 disabled:opacity-50 transition-colors"
                            >
                                Sonraki
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
