'use client'

import { useState, useEffect } from 'react'
import { adminApi, AdminSettings, AdminSettingsUpdate, AdminAuditLogItem } from '@/lib/api'
import { useAdminStore } from '@/stores/admin-store'

export default function AdminSettingsPage() {
    const { token } = useAdminStore()
    const [settings, setSettings] = useState<AdminSettings | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
    const [history, setHistory] = useState<AdminAuditLogItem[]>([])

    const [formState, setFormState] = useState<AdminSettingsUpdate>({
        registration_enabled: true,
        max_teams_per_user: 5,
        ai_features_enabled: true,
        announcement_message: ''
    })

    useEffect(() => {
        if (!token) return

        const fetchSettings = async () => {
            try {
                const [data, historyData] = await Promise.all([
                    adminApi.getSettings(token),
                    adminApi.settingsHistory(token, { size: 10 })
                ])
                setSettings(data)
                setFormState({
                    registration_enabled: data.registration_enabled,
                    max_teams_per_user: data.max_teams_per_user,
                    ai_features_enabled: data.ai_features_enabled,
                    announcement_message: data.announcement_message || ''
                })
                setHistory(historyData.items)
            } catch (error) {
                console.error("Failed to fetch settings or history:", error)
                showToast("Veriler yüklenirken bir hata oluştu.", "error")
            } finally {
                setLoading(false)
            }
        }

        fetchSettings()
    }, [token])

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 3000)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!token) return
        
        setSaving(true)
        try {
            const updateData: AdminSettingsUpdate = {
                ...formState,
                announcement_message: formState.announcement_message?.trim() || null
            }
            
            const updated = await adminApi.updateSettings(token, updateData)
            setSettings(updated)
            showToast("Ayarlar başarıyla güncellendi.", "success")
            
            // Refresh history
            const historyData = await adminApi.settingsHistory(token, { size: 10 })
            setHistory(historyData.items)
        } catch (error) {
            console.error("Failed to update settings:", error)
            showToast("Ayarlar güncellenirken bir hata oluştu.", "error")
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-500/20 border-t-violet-500"></div>
                    <p className="text-sm text-white/50">Ayarlar yükleniyor...</p>
                </div>
            </div>
        )
    }

    return (
        <main className="mx-auto max-w-4xl p-6 md:p-12">
            <div className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-white">Sistem Ayarları</h1>
                    <p className="mt-1 text-sm text-white/50">Platform genelindeki özellikleri ve kısıtlamaları yönetin.</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6 backdrop-blur-sm">
                    <div className="space-y-6">
                        {/* Registration Toggle */}
                        <div className="flex items-center justify-between">
                            <div>
                                <label className="text-sm font-medium text-white">Yeni Kullanıcı Kaydı</label>
                                <p className="text-xs text-white/50">Sisteme yeni kullanıcıların kayıt olabilmesine izin ver.</p>
                            </div>
                            <label className="relative inline-flex cursor-pointer items-center">
                                <input 
                                    type="checkbox" 
                                    className="peer sr-only" 
                                    checked={formState.registration_enabled}
                                    onChange={(e) => setFormState({...formState, registration_enabled: e.target.checked})}
                                />
                                <div className="peer h-6 w-11 rounded-full bg-white/10 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:bg-violet-500 peer-checked:after:translate-x-full"></div>
                            </label>
                        </div>

                        {/* AI Features Toggle */}
                        <div className="flex items-center justify-between">
                            <div>
                                <label className="text-sm font-medium text-white">Yapay Zeka Özellikleri</label>
                                <p className="text-xs text-white/50">Platform genelinde yapay zeka asistanı ve önerilerini aktif et.</p>
                            </div>
                            <label className="relative inline-flex cursor-pointer items-center">
                                <input 
                                    type="checkbox" 
                                    className="peer sr-only" 
                                    checked={formState.ai_features_enabled}
                                    onChange={(e) => setFormState({...formState, ai_features_enabled: e.target.checked})}
                                />
                                <div className="peer h-6 w-11 rounded-full bg-white/10 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:bg-violet-500 peer-checked:after:translate-x-full"></div>
                            </label>
                        </div>

                        {/* Max Teams Per User */}
                        <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-6">
                            <label className="text-sm font-medium text-white">Kullanıcı Başına Maksimum Takım</label>
                            <p className="text-xs text-white/50">Bir kullanıcının oluşturabileceği veya sahibi olabileceği maksimum takım sayısı.</p>
                            <input 
                                type="number" 
                                min="1"
                                max="100"
                                className="mt-1 block w-full rounded-lg border border-white/[0.06] bg-white/[0.03] px-4 py-2 text-sm text-white placeholder-white/20 outline-none transition focus:border-violet-500/50 focus:bg-white/[0.05]"
                                value={formState.max_teams_per_user}
                                onChange={(e) => setFormState({...formState, max_teams_per_user: parseInt(e.target.value) || 1})}
                            />
                        </div>

                        {/* Announcement Message */}
                        <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-6">
                            <label className="text-sm font-medium text-white">Genel Duyuru Mesajı</label>
                            <p className="text-xs text-white/50">Kullanıcılara gösterilecek opsiyonel banner metni. Boş bırakırsanız gizlenir.</p>
                            <textarea 
                                rows={3}
                                className="mt-1 block w-full resize-none rounded-lg border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/20 outline-none transition focus:border-violet-500/50 focus:bg-white/[0.05]"
                                placeholder="Örn: Sistem 22:00'da bakıma girecektir..."
                                value={formState.announcement_message || ''}
                                onChange={(e) => setFormState({...formState, announcement_message: e.target.value})}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:pointer-events-none disabled:opacity-50"
                    >
                        {saving ? (
                            <>
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white"></div>
                                Kaydediliyor...
                            </>
                        ) : (
                            'Ayarları Kaydet'
                        )}
                    </button>
                </div>
            </form>

            <div className="mt-12">
                <h2 className="text-lg font-medium text-white mb-4">Geçmiş Değişiklikler</h2>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-sm overflow-hidden">
                    {history.length > 0 ? (
                        <table className="w-full text-left text-sm text-white/70">
                            <thead className="bg-white/[0.02] text-xs uppercase text-white/50 border-b border-white/[0.06]">
                                <tr>
                                    <th className="px-6 py-4 font-medium">Tarih</th>
                                    <th className="px-6 py-4 font-medium">Yönetici</th>
                                    <th className="px-6 py-4 font-medium">Detay</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                                {history.map((log) => (
                                    <tr key={log.id} className="hover:bg-white/[0.02] transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {new Date(log.created_at).toLocaleString('tr-TR')}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {log.admin_email}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="max-w-md truncate text-xs font-mono text-white/50 bg-white/[0.05] p-1.5 rounded">
                                                {JSON.stringify(log.detail)}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="p-8 text-center text-sm text-white/50">
                            Geçmiş ayar değişikliği bulunmuyor.
                        </div>
                    )}
                </div>
            </div>

            {/* Toast Notification */}
            {toast && (
                <div className="fixed bottom-6 right-6 z-50 animate-[slideIn_0.3s_ease-out]">
                    <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${
                        toast.type === 'success' 
                            ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' 
                            : 'border-red-500/20 bg-red-500/10 text-red-400'
                    }`}>
                        {toast.type === 'success' ? (
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        ) : (
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        )}
                        <span className="text-sm font-medium">{toast.message}</span>
                    </div>
                </div>
            )}
        </main>
    )
}
