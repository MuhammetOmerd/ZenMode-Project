'use client'

import React, { useEffect, useState } from 'react'
import { adminApi, AdminLogItem, AdminLogListResponse } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { 
    Activity, Loader2, AlertTriangle, User, Users, FolderKanban, 
    Trash2, PauseCircle, PlayCircle, ShieldIcon, Database, Terminal
} from 'lucide-react'

// Map actions to descriptive UI
const ActionTypes: Record<string, { label: string, icon: any, color: string, bg: string }> = {
    'team_frozen': { label: 'Takım Donduruldu', icon: PauseCircle, color: 'text-amber-600', bg: 'bg-amber-500/10' },
    'team_unfrozen': { label: 'Takım Aktifleştirildi', icon: PlayCircle, color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
    'team_deleted': { label: 'Takım Silindi', icon: Trash2, color: 'text-red-600', bg: 'bg-red-500/10' },
    'team_restored': { label: 'Takım Kurtarıldı', icon: Activity, color: 'text-blue-600', bg: 'bg-blue-500/10' },
    // Default fallback
    'default': { label: 'Sistem İşlemi', icon: Terminal, color: 'text-slate-600', bg: 'bg-slate-500/10' }
}

export default function AdminLogsPage() {
    const { token } = useAuthStore()
    const [data, setData] = useState<AdminLogListResponse | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [page, setPage] = useState(1)

    useEffect(() => {
        if (!token) return
        const fetchLogs = async () => {
            setLoading(true)
            try {
                const res = await adminApi.logs(token, { page, size: 50 })
                setData(res)
                setError(null)
            } catch (err: any) {
                setError(err.response?.data?.detail || 'Kayıtlar yüklenirken hata oluştu.')
            } finally {
                setLoading(false)
            }
        }
        fetchLogs()
    }, [token, page])

    const formatDate = (isoString: string) => {
        const date = new Date(isoString);
        return new Intl.DateTimeFormat('tr-TR', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }).format(date);
    }

    if (error) {
        return (
            <div className="flex flex-col flex-1 items-center justify-center p-8 text-center bg-[#0B1120] rounded-2xl border border-slate-800">
                <AlertTriangle size={32} className="text-red-500 mb-3" />
                <h3 className="text-lg font-semibold text-white mb-2">Hata Oluştu</h3>
                <p className="text-slate-400 text-sm max-w-sm">{error}</p>
            </div>
        )
    }

    return (
        <div className="flex flex-col flex-1">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-white mb-2 flex items-center gap-2">
                    <Database size={24} className="text-blue-400" /> Sistem Hareket Dökümü (Audit Log)
                </h1>
                <p className="text-slate-400">Platform üzerinde gerçekleştirilen tüm kritik yönetimsel işlemlerin kayıtları.</p>
            </div>

            <div className="bg-[#0f172a] rounded-2xl border border-slate-800 flex flex-col flex-1 overflow-hidden relative">
                {loading && (
                    <div className="absolute inset-0 bg-[#0f172a]/50 backdrop-blur-sm z-10 flex flex-col items-center justify-center">
                        <Loader2 size={32} className="animate-spin text-blue-500 mb-4" />
                        <span className="text-sm font-medium text-slate-300">Kayıtlar yükleniyor...</span>
                    </div>
                )}
                <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-[#1e293b] sticky top-0 z-0">
                            <tr>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Zaman</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Eylem</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Admin / Kullanıcı</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Etkilenen Takım</th>
                                <th scope="col" className="px-6 py-4 font-semibold text-slate-300">Detaylar</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {data?.items.map((log) => {
                                const typeInfo = ActionTypes[log.action] || ActionTypes['default'];
                                const Icon = typeInfo.icon;
                                return (
                                    <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                                        <td className="px-6 py-4 text-slate-400 font-medium">
                                            {formatDate(log.created_at)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-semibold ${typeInfo.bg} ${typeInfo.color}`}>
                                                <Icon size={14} /> {typeInfo.label}
                                            </span>
                                            {log.action === 'default' && <span className="ml-2 text-xs text-slate-500">[{log.action}]</span>}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="bg-slate-800 p-1.5 rounded-full border border-slate-700">
                                                    {log.user_email?.includes('admin') || log.user_email?.includes('root') ? (
                                                        <ShieldIcon size={14} className="text-violet-400" />
                                                    ) : (
                                                        <User size={14} className="text-slate-400" />
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="text-slate-200 font-medium">{log.user_email || 'Bilinmiyor (Sistem)'}</p>
                                                    <p className="text-[11px] text-slate-500 font-mono tracking-tighter">{log.user_id || '-'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="bg-slate-800 p-1.5 rounded-md border border-slate-700 text-blue-400">
                                                    <Users size={14} />
                                                </div>
                                                <div>
                                                    <p className="text-slate-200 font-medium">{log.team_name || 'Silinmiş Takım'}</p>
                                                    <p className="text-[11px] text-slate-500 font-mono tracking-tighter">{log.team_id}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-slate-400 text-[13px]">
                                            {log.metadata_ ? JSON.stringify(log.metadata_) : '-'}
                                        </td>
                                    </tr>
                                )
                            })}
                            
                            {data?.items.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                                        Hiçbir işlem kaydı bulunamadı.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                
                {/* Pagination */}
                {data && data.total > data.size && (
                    <div className="px-6 py-4 border-t border-slate-800 bg-[#1e293b] flex items-center justify-between">
                        <span className="text-sm text-slate-400">
                            Toplam <span className="font-medium text-white">{data.total}</span> kayıttan 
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
