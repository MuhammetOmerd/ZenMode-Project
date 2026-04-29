'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAdminStore } from '@/stores/admin-store'
import { api } from '@/lib/api'

interface AuditLog {
    id: string
    admin_user_id: string
    action: string
    target_type: string
    target_id: string
    detail?: any
    created_at: string
    admin_email?: string
}

export default function AuditLogsPage() {
    const [logs, setLogs] = useState<AuditLog[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const size = 50

    // Filters
    const [actionFilter, setActionFilter] = useState('')
    const [adminIdFilter, setAdminIdFilter] = useState('')
    const [expandedLog, setExpandedLog] = useState<string | null>(null)

    const fetchLogs = async () => {
        setIsLoading(true)
        try {
            const token = useAdminStore.getState().adminToken
            if (!token) return

            const params = new URLSearchParams({
                page: page.toString(),
                size: size.toString(),
            })

            if (actionFilter) params.append('action', actionFilter)
            if (adminIdFilter) params.append('admin_id', adminIdFilter)

            const res = await api.get(`/v1/admin/audit-logs?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` }
            })

            setLogs(res.data.items)
            setTotal(res.data.total)
        } catch (error) {
            console.error('Failed to fetch audit logs', error)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchLogs()
    }, [page, actionFilter, adminIdFilter])

    const totalPages = Math.ceil(total / size)

    return (
        <main className="mx-auto max-w-7xl px-6 py-12">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Denetim Kayıtları (Audit Logs)</h1>
                    <p className="mt-1 text-sm text-white/50">Sistem üzerindeki tüm kritik yönetici işlemlerini izleyin.</p>
                </div>
            </div>

            {/* Filters */}
            <div className="mb-6 flex flex-wrap gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div>
                    <label className="mb-1 block text-xs font-medium text-white/50">İşlem Filtresi</label>
                    <input
                        type="text"
                        placeholder="Örn. admin_team_deleted"
                        value={actionFilter}
                        onChange={(e) => {
                            setActionFilter(e.target.value)
                            setPage(1)
                        }}
                        className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500/50"
                    />
                </div>
                <div>
                    <label className="mb-1 block text-xs font-medium text-white/50">Admin ID</label>
                    <input
                        type="text"
                        placeholder="Yönetici ID'si"
                        value={adminIdFilter}
                        onChange={(e) => {
                            setAdminIdFilter(e.target.value)
                            setPage(1)
                        }}
                        className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-sm text-white outline-none focus:border-violet-500/50"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-white/70">
                        <thead className="bg-white/[0.02] text-xs uppercase text-white/50">
                            <tr>
                                <th className="px-6 py-4 font-medium">Tarih</th>
                                <th className="px-6 py-4 font-medium">Admin</th>
                                <th className="px-6 py-4 font-medium">İşlem</th>
                                <th className="px-6 py-4 font-medium">Hedef</th>
                                <th className="px-6 py-4 font-medium text-right">Detaylar</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-white/50">Yükleniyor...</td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-white/50">Kayıt bulunamadı.</td>
                                </tr>
                            ) : (
                                logs.map((log) => (
                                    <React.Fragment key={log.id}>
                                        <tr className="hover:bg-white/[0.02] transition">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {new Date(log.created_at).toLocaleString('tr-TR')}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-white">{log.admin_email || 'Bilinmeyen'}</span>
                                                    <span className="text-xs text-white/40">{log.admin_user_id}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="rounded bg-violet-500/10 px-2 py-1 text-xs font-medium text-violet-400">
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-white capitalize">{log.target_type}</span>
                                                    <span className="text-xs text-white/40">{log.target_id}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button
                                                    onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                                                    className="rounded px-3 py-1.5 text-xs font-medium bg-white/[0.05] text-white/80 hover:bg-white/[0.1] transition"
                                                >
                                                    {expandedLog === log.id ? 'Kapat' : 'Göster'}
                                                </button>
                                            </td>
                                        </tr>
                                        {/* Expandable JSON Detail Row */}
                                        <AnimatePresence>
                                            {expandedLog === log.id && (
                                                <motion.tr
                                                    initial={{ opacity: 0, height: 0 }}
                                                    animate={{ opacity: 1, height: 'auto' }}
                                                    exit={{ opacity: 0, height: 0 }}
                                                    className="bg-[#0f0f13]"
                                                >
                                                    <td colSpan={5} className="px-6 py-4">
                                                        <div className="rounded-lg bg-black/40 p-4 border border-white/[0.05]">
                                                            <h4 className="mb-2 text-xs font-semibold text-white/50 uppercase">İşlem Detayları (JSON)</h4>
                                                            <pre className="text-xs text-violet-300 overflow-x-auto whitespace-pre-wrap">
                                                                {JSON.stringify(log.detail, null, 2)}
                                                            </pre>
                                                        </div>
                                                    </td>
                                                </motion.tr>
                                            )}
                                        </AnimatePresence>
                                    </React.Fragment>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-white/[0.06] bg-white/[0.01] px-6 py-4">
                        <span className="text-sm text-white/50">
                            Toplam <span className="font-medium text-white">{total}</span> kayıt
                        </span>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="rounded-lg bg-white/[0.05] px-3 py-1.5 text-sm font-medium text-white/80 hover:bg-white/[0.1] disabled:opacity-50"
                            >
                                Önceki
                            </button>
                            <span className="px-3 py-1.5 text-sm text-white/50">
                                {page} / {totalPages}
                            </span>
                            <button
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                disabled={page === totalPages}
                                className="rounded-lg bg-white/[0.05] px-3 py-1.5 text-sm font-medium text-white/80 hover:bg-white/[0.1] disabled:opacity-50"
                            >
                                Sonraki
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </main>
    )
}
