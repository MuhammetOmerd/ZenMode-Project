'use client'

import { useEffect, useRef, useState } from 'react'
import { adminApi } from '@/lib/api'
import { useAdminStore } from '@/stores/admin-store'
import { useRouter } from 'next/navigation'
import { applyTheme, normalizeThemeMode } from '@/lib/theme'

type SettingsState = {
    site_name: string
    maintenance_mode: boolean
    registration_enabled: boolean
    max_teams_per_user: number
    require_email_verification: boolean
    session_timeout_minutes: number
    max_login_attempts: number
    ai_features_enabled: boolean
    default_ai_model: string
    default_theme: string
    system_email_sender: string
    announcement_message: string
    team_member_limit: number
}

type HistoryItem = {
    id: string
    admin_email: string
    created_at: string
    detail: {
        changed_fields?: Record<string, { before: unknown; after: unknown }>
        before?: Record<string, unknown>
        after?: Record<string, unknown>
        is_rollback?: boolean
        rollback_from_audit_log_id?: string
    } | null
}

const DEFAULT: SettingsState = {
    site_name: 'ZenMode',
    maintenance_mode: false,
    registration_enabled: true,
    max_teams_per_user: 5,
    require_email_verification: false,
    session_timeout_minutes: 1440,
    max_login_attempts: 5,
    ai_features_enabled: true,
    default_ai_model: 'gemini-1.5-pro',
    default_theme: 'dark',
    system_email_sender: 'noreply@zenmode.app',
    announcement_message: '',
    team_member_limit: 25,
}

const TABS = ['Genel', 'Güvenlik', 'Yapay Zeka', 'Görünüm'] as const
type Tab = typeof TABS[number]

export default function AdminSettingsPage() {
    const router = useRouter()
    const { adminToken, isAdminAuthenticated } = useAdminStore()
    const [mounted, setMounted] = useState(false)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [form, setForm] = useState<SettingsState>(DEFAULT)
    const [history, setHistory] = useState<HistoryItem[]>([])
    const [scheduledAnnouncements, setScheduledAnnouncements] = useState<Array<{ id: string; title: string; target_type: string; target_team_id: string | null; scheduled_for: string; status: string }>>([])
    const [announcementTitle, setAnnouncementTitle] = useState('')
    const [announcementMessage, setAnnouncementMessage] = useState('')
    const [announcementWhen, setAnnouncementWhen] = useState('')
    const [announcementTargetType, setAnnouncementTargetType] = useState<'all' | 'team'>('all')
    const [announcementTargetTeamId, setAnnouncementTargetTeamId] = useState('')
    const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([])
    const [tab, setTab] = useState<Tab>('Genel')
    const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null)
    const [rollingBackId, setRollingBackId] = useState<string | null>(null)
    const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

    // Step 1: mark as mounted (client-only)
    useEffect(() => {
        setMounted(true)
    }, [])

    // Step 2: once mounted, check auth and load data
    useEffect(() => {
        if (!mounted) return

        if (!isAdminAuthenticated || !adminToken) {
            router.replace('/admin/login')
            return
        }

        let cancelled = false

        async function load() {
            try {
                const data = await adminApi.getSettings(adminToken!)
                if (cancelled) return
                setForm({
                    site_name: data.site_name ?? DEFAULT.site_name,
                    maintenance_mode: data.maintenance_mode ?? false,
                    registration_enabled: data.registration_enabled ?? true,
                    max_teams_per_user: data.max_teams_per_user ?? 5,
                    require_email_verification: data.require_email_verification ?? false,
                    session_timeout_minutes: data.session_timeout_minutes ?? 1440,
                    max_login_attempts: data.max_login_attempts ?? 5,
                    ai_features_enabled: data.ai_features_enabled ?? true,
                    default_ai_model: data.default_ai_model ?? 'gemini-1.5-pro',
                    default_theme: data.default_theme ?? 'dark',
                    system_email_sender: data.system_email_sender ?? 'noreply@zenmode.app',
                    announcement_message: data.announcement_message ?? '',
                    team_member_limit: data.team_member_limit ?? 25,
                })
                try {
                    const [hist, anns, teamRes] = await Promise.all([
                        adminApi.settingsHistory(adminToken!, { size: 10 }),
                        adminApi.listScheduledAnnouncements(adminToken!),
                        adminApi.teams(adminToken!, { page: 1, size: 100 }),
                    ])
                    if (!cancelled) setHistory(hist.items ?? [])
                    if (!cancelled) setScheduledAnnouncements((anns.items || []).map(a => ({
                        id: a.id,
                        title: a.title,
                        target_type: a.target_type,
                        target_team_id: a.target_team_id,
                        scheduled_for: a.scheduled_for,
                        status: a.status,
                    })))
                    if (!cancelled) setTeams((teamRes.items || []).map(t => ({ id: t.id, name: t.name })))
                } catch {
                    if (!cancelled) setHistory([])
                }
            } catch (err: any) {
                if (cancelled) return
                notify('Ayarlar yüklenemedi: ' + (err?.response?.data?.detail ?? err?.message ?? 'Bilinmeyen hata'), false)
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        load()
        return () => { cancelled = true }
    }, [mounted, isAdminAuthenticated, adminToken, router])

    function notify(msg: string, ok: boolean) {
        if (toastTimer.current) clearTimeout(toastTimer.current)
        setToast({ msg, ok })
        toastTimer.current = setTimeout(() => setToast(null), 4000)
    }

    async function handleRollback(auditLogId: string) {
        if (!adminToken) return
        const confirmed = window.confirm('Bu kaydın öncesindeki ayar durumuna geri dönmek istiyor musunuz?')
        if (!confirmed) return
        setRollingBackId(auditLogId)
        try {
            const updated = await adminApi.rollbackSettings(adminToken, auditLogId)
            setForm({
                site_name: updated.site_name ?? DEFAULT.site_name,
                maintenance_mode: updated.maintenance_mode ?? false,
                registration_enabled: updated.registration_enabled ?? true,
                max_teams_per_user: updated.max_teams_per_user ?? 5,
                require_email_verification: updated.require_email_verification ?? false,
                session_timeout_minutes: updated.session_timeout_minutes ?? 1440,
                max_login_attempts: updated.max_login_attempts ?? 5,
                ai_features_enabled: updated.ai_features_enabled ?? true,
                default_ai_model: updated.default_ai_model ?? 'gemini-1.5-pro',
                default_theme: updated.default_theme ?? 'dark',
                system_email_sender: updated.system_email_sender ?? 'noreply@zenmode.app',
                announcement_message: updated.announcement_message ?? '',
                team_member_limit: updated.team_member_limit ?? 25,
            })
            applyTheme(normalizeThemeMode(updated.default_theme ?? 'dark'), true)
            window.dispatchEvent(new CustomEvent('system.settings_updated', { detail: updated }))
            try {
                const hist = await adminApi.settingsHistory(adminToken, { size: 10 })
                setHistory(hist.items ?? [])
            } catch {
                setHistory([])
            }
            notify('Ayarlar başarıyla geri alındı.', true)
        } catch (err: any) {
            notify('Rollback başarısız: ' + (err?.response?.data?.detail ?? err?.message ?? 'Hata'), false)
        } finally {
            setRollingBackId(null)
        }
    }

    async function handleSave(e: React.FormEvent) {
        e.preventDefault()
        if (!adminToken) return
        setSaving(true)
        try {
            const updated = await adminApi.updateSettings(adminToken, {
                ...form,
                announcement_message: form.announcement_message.trim() || null,
            } as any)
            setForm({
                site_name: updated.site_name ?? DEFAULT.site_name,
                maintenance_mode: updated.maintenance_mode ?? false,
                registration_enabled: updated.registration_enabled ?? true,
                max_teams_per_user: updated.max_teams_per_user ?? 5,
                require_email_verification: updated.require_email_verification ?? false,
                session_timeout_minutes: updated.session_timeout_minutes ?? 1440,
                max_login_attempts: updated.max_login_attempts ?? 5,
                ai_features_enabled: updated.ai_features_enabled ?? true,
                default_ai_model: updated.default_ai_model ?? 'gemini-1.5-pro',
                default_theme: updated.default_theme ?? 'dark',
                system_email_sender: updated.system_email_sender ?? 'noreply@zenmode.app',
                announcement_message: updated.announcement_message ?? '',
                team_member_limit: updated.team_member_limit ?? 25,
            })
            applyTheme(normalizeThemeMode(updated.default_theme ?? form.default_theme), true)
            window.dispatchEvent(new CustomEvent('system.settings_updated', { detail: updated }))
            try {
                const hist = await adminApi.settingsHistory(adminToken, { size: 10 })
                setHistory(hist.items ?? [])
            } catch {
                // Settings save should stay successful even if history fetch fails.
            }
            notify('Ayarlar başarıyla kaydedildi.', true)
        } catch (err: any) {
            notify('Kaydedilemedi: ' + (err?.response?.data?.detail ?? err?.message ?? 'Hata'), false)
        } finally {
            setSaving(false)
        }
    }

    function toggle(key: keyof SettingsState) {
        setForm(f => ({ ...f, [key]: !f[key] }))
    }
    function set(key: keyof SettingsState, val: string | number) {
        setForm(f => ({ ...f, [key]: val }))
    }

    async function handleScheduleAnnouncement() {
        if (!adminToken) return
        if (!announcementTitle.trim() || !announcementMessage.trim() || !announcementWhen) {
            notify('Duyuru başlık, mesaj ve tarih/saat zorunludur.', false)
            return
        }
        if (announcementTargetType === 'team' && !announcementTargetTeamId) {
            notify('Takım hedefi için takım seçin.', false)
            return
        }
        try {
            await adminApi.scheduleAnnouncement(adminToken, {
                title: announcementTitle.trim(),
                message: announcementMessage.trim(),
                scheduled_for: new Date(announcementWhen).toISOString(),
                target_type: announcementTargetType,
                target_team_id: announcementTargetType === 'team' ? announcementTargetTeamId : null,
            })
            const anns = await adminApi.listScheduledAnnouncements(adminToken)
            setScheduledAnnouncements((anns.items || []).map(a => ({
                id: a.id,
                title: a.title,
                target_type: a.target_type,
                target_team_id: a.target_team_id,
                scheduled_for: a.scheduled_for,
                status: a.status,
            })))
            setAnnouncementTitle('')
            setAnnouncementMessage('')
            setAnnouncementWhen('')
            setAnnouncementTargetType('all')
            setAnnouncementTargetTeamId('')
            notify('Duyuru planlandı.', true)
        } catch (err: any) {
            notify('Duyuru planlanamadı: ' + (err?.response?.data?.detail ?? err?.message ?? 'Hata'), false)
        }
    }

    // Don't render anything until mounted (avoids hydration mismatch)
    if (!mounted) return null

    if (loading) {
        return (
            <div className="flex items-center justify-center" style={{ minHeight: '60vh' }}>
                <div style={{ textAlign: 'center' }}>
                    <div className="spin-ring" />
                    <p style={{ marginTop: 16, color: '#94a3b8', fontSize: 14 }}>Ayarlar yükleniyor...</p>
                </div>
                <style>{`.spin-ring{width:40px;height:40px;border:3px solid #334155;border-top-color:#7c3aed;border-radius:50%;animation:spin 0.8s linear infinite;margin:auto}.@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
        )
    }

    const Toggle = ({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: () => void }) => (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <div>
                <p style={{ color: '#e2e8f0', fontWeight: 500, fontSize: 14, margin: 0 }}>{label}</p>
                <p style={{ color: '#64748b', fontSize: 12, margin: '4px 0 0 0' }}>{desc}</p>
            </div>
            <button
                type="button"
                onClick={onChange}
                style={{
                    width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
                    background: checked ? '#7c3aed' : '#334155',
                    position: 'relative', transition: 'background 0.2s', flexShrink: 0
                }}
            >
                <span style={{
                    position: 'absolute', top: 2, left: checked ? 22 : 2,
                    width: 20, height: 20, borderRadius: '50%', background: '#fff',
                    transition: 'left 0.2s'
                }} />
            </button>
        </div>
    )

    const Field = ({ label, desc, value, onChange, type = 'text', min }: any) => (
        <div style={{ padding: '16px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <p style={{ color: '#e2e8f0', fontWeight: 500, fontSize: 14, margin: '0 0 4px 0' }}>{label}</p>
            <p style={{ color: '#64748b', fontSize: 12, margin: '0 0 8px 0' }}>{desc}</p>
            <input
                type={type}
                min={min}
                value={value}
                onChange={onChange}
                style={{
                    width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 14px',
                    color: '#e2e8f0', fontSize: 14, outline: 'none'
                }}
            />
        </div>
    )

    const Select = ({ label, desc, value, options, onChange }: any) => (
        <div style={{ padding: '16px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <p style={{ color: '#e2e8f0', fontWeight: 500, fontSize: 14, margin: '0 0 4px 0' }}>{label}</p>
            <p style={{ color: '#64748b', fontSize: 12, margin: '0 0 8px 0' }}>{desc}</p>
            <select
                value={value}
                onChange={onChange}
                style={{
                    width: '100%', boxSizing: 'border-box', background: '#1e293b',
                    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 14px',
                    color: '#e2e8f0', fontSize: 14, outline: 'none', cursor: 'pointer'
                }}
            >
                {options.map((o: string) => <option key={o} value={o}>{o}</option>)}
            </select>
        </div>
    )

    const Textarea = ({ label, desc, value, onChange }: any) => (
        <div style={{ padding: '16px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <p style={{ color: '#e2e8f0', fontWeight: 500, fontSize: 14, margin: '0 0 4px 0' }}>{label}</p>
            <p style={{ color: '#64748b', fontSize: 12, margin: '0 0 8px 0' }}>{desc}</p>
            <textarea
                value={value}
                onChange={onChange}
                rows={3}
                style={{
                    width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 14px',
                    color: '#e2e8f0', fontSize: 14, outline: 'none', resize: 'none'
                }}
            />
        </div>
    )

    return (
        <main style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
            {/* Header */}
            <div style={{ marginBottom: 32 }}>
                <h1 style={{ color: '#f1f5f9', fontSize: 24, fontWeight: 700, margin: 0 }}>Sistem Ayarları</h1>
                <p style={{ color: '#64748b', fontSize: 14, marginTop: 6 }}>Platform genelindeki özellikleri ve kısıtlamaları yönetin.</p>
            </div>

            {/* Tab Bar */}
            <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 4, marginBottom: 24 }}>
                {TABS.map(t => (
                    <button
                        key={t}
                        type="button"
                        onClick={() => setTab(t)}
                        style={{
                            flex: 1, padding: '8px 12px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, transition: 'all 0.15s',
                            background: tab === t ? 'rgba(124,58,237,0.2)' : 'transparent',
                            color: tab === t ? '#a78bfa' : '#64748b',
                            outline: tab === t ? '1px solid rgba(124,58,237,0.3)' : 'none'
                        }}
                    >
                        {t}
                    </button>
                ))}
            </div>

            {/* Form */}
            <form onSubmit={handleSave}>
                <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: '0 24px', marginBottom: 24 }}>

                    {tab === 'Genel' && <>
                        <Field label="Platform Adı" desc="Uygulamanın genel görünen adı" value={form.site_name} onChange={(e: any) => set('site_name', e.target.value)} />
                        <Toggle label="Bakım Modu" desc="Açıkken yalnızca adminler giriş yapabilir" checked={form.maintenance_mode} onChange={() => toggle('maintenance_mode')} />
                        <Toggle label="Yeni Kullanıcı Kaydı" desc="Yeni kullanıcıların sisteme kayıt olmasına izin ver" checked={form.registration_enabled} onChange={() => toggle('registration_enabled')} />
                        <Field label="Kullanıcı Başına Maks. Takım" desc="Bir kullanıcının oluşturabileceği maksimum takım sayısı" type="number" min={1} value={form.max_teams_per_user} onChange={(e: any) => set('max_teams_per_user', parseInt(e.target.value) || 1)} />
                        <Field label="Takım Üye Limiti" desc="Takım/lisans kapasite hesaplamalarında kullanılacak varsayılan üye limiti" type="number" min={1} value={form.team_member_limit} onChange={(e: any) => set('team_member_limit', parseInt(e.target.value) || 1)} />
                    </>}

                    {tab === 'Güvenlik' && <>
                        <Toggle label="E-posta Doğrulaması" desc="Yeni kullanıcılar e-postalarını doğrulamak zorunda" checked={form.require_email_verification} onChange={() => toggle('require_email_verification')} />
                        <Field label="Oturum Zaman Aşımı (Dakika)" desc="Hareketsiz kalındığında oturumu sonlandır" type="number" min={1} value={form.session_timeout_minutes} onChange={(e: any) => set('session_timeout_minutes', parseInt(e.target.value) || 1)} />
                        <Field label="Maksimum Giriş Denemesi" desc="Hatalı şifre sonrası hesabı kilitleme sınırı" type="number" min={1} value={form.max_login_attempts} onChange={(e: any) => set('max_login_attempts', parseInt(e.target.value) || 1)} />
                    </>}

                    {tab === 'Yapay Zeka' && <>
                        <Toggle label="Yapay Zeka Özellikleri" desc="Platform genelinde AI asistanını aktif et" checked={form.ai_features_enabled} onChange={() => toggle('ai_features_enabled')} />
                        <Select label="Varsayılan AI Modeli" desc="Sistemde kullanılacak yapay zeka modeli" value={form.default_ai_model} options={['gemini-1.5-pro', 'gpt-4o', 'claude-3-opus']} onChange={(e: any) => set('default_ai_model', e.target.value)} />
                    </>}

                    {tab === 'Görünüm' && <>
                        <Select label="Varsayılan Tema" desc="Yeni kullanıcılar için varsayılan tema" value={form.default_theme} options={['dark', 'light', 'system']} onChange={(e: any) => set('default_theme', e.target.value)} />
                        <Field label="Sistem E-posta Göndericisi" desc="Sistem bildirimleri için gönderici adres" value={form.system_email_sender} onChange={(e: any) => set('system_email_sender', e.target.value)} />
                        <Textarea label="Duyuru Mesajı" desc="Tüm kullanıcılara gösterilecek banner mesajı (boş bırakırsan gizlenir)" value={form.announcement_message} onChange={(e: any) => set('announcement_message', e.target.value)} />
                    </>}
                </div>

                {/* Save Button */}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                        type="submit"
                        disabled={saving}
                        style={{
                            background: saving ? '#4c1d95' : '#7c3aed', color: '#fff', border: 'none', borderRadius: 8,
                            padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer',
                            opacity: saving ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 8
                        }}
                    >
                        {saving && <span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />}
                        {saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
                    </button>
                </div>
            </form>

            <div style={{ marginTop: 28, background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 20 }}>
                <h2 style={{ color: '#e2e8f0', fontSize: 18, fontWeight: 600, margin: 0 }}>Duyuru ve Bakım Planlayıcı</h2>
                <p style={{ color: '#64748b', fontSize: 12, marginTop: 6, marginBottom: 14 }}>Duyuruyu ileri bir tarih/saat için planla ve hedef kitle seç.</p>
                <div style={{ display: 'grid', gap: 8 }}>
                    <input value={announcementTitle} onChange={(e) => setAnnouncementTitle(e.target.value)} placeholder="Duyuru başlığı" style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0' }} />
                    <textarea value={announcementMessage} onChange={(e) => setAnnouncementMessage(e.target.value)} rows={3} placeholder="Duyuru mesajı" style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', resize: 'vertical' }} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                        <input type="datetime-local" value={announcementWhen} onChange={(e) => setAnnouncementWhen(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0' }} />
                        <select value={announcementTargetType} onChange={(e) => setAnnouncementTargetType(e.target.value as 'all' | 'team')} style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0' }}>
                            <option value="all">Tüm Kullanıcılar</option>
                            <option value="team">Belirli Takım</option>
                        </select>
                        <select value={announcementTargetTeamId} onChange={(e) => setAnnouncementTargetTeamId(e.target.value)} disabled={announcementTargetType !== 'team'} style={{ width: '100%', boxSizing: 'border-box', background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', opacity: announcementTargetType === 'team' ? 1 : 0.6 }}>
                            <option value="">Takım seç</option>
                            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button type="button" onClick={handleScheduleAnnouncement} style={{ background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                            Planla
                        </button>
                    </div>
                </div>
                {scheduledAnnouncements.length > 0 && (
                    <div style={{ marginTop: 12, display: 'grid', gap: 6 }}>
                        {scheduledAnnouncements.map((a) => (
                            <div key={a.id} style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: '8px 10px' }}>
                                <div style={{ color: '#e2e8f0', fontSize: 13, fontWeight: 600 }}>{a.title}</div>
                                <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 2 }}>
                                    {new Date(a.scheduled_for).toLocaleString('tr-TR')} · {a.target_type === 'all' ? 'Tüm Kullanıcılar' : `Takım: ${a.target_team_id}`} · {a.status}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* History */}
            {history.length > 0 && (
                <div style={{ marginTop: 48 }}>
                    <h2 style={{ color: '#e2e8f0', fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Geçmiş Değişiklikler</h2>
                    <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                                    <th style={{ padding: '12px 16px', color: '#64748b', textAlign: 'left', fontWeight: 500, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Tarih</th>
                                    <th style={{ padding: '12px 16px', color: '#64748b', textAlign: 'left', fontWeight: 500, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Yönetici</th>
                                    <th style={{ padding: '12px 16px', color: '#64748b', textAlign: 'left', fontWeight: 500, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Detay</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((h, i) => (
                                    <tr key={h.id} style={{ borderBottom: i < history.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}>
                                        <td style={{ padding: '12px 16px', color: '#94a3b8' }}>{new Date(h.created_at).toLocaleString('tr-TR')}</td>
                                        <td style={{ padding: '12px 16px', color: '#94a3b8' }}>{h.admin_email}</td>
                                        <td style={{ padding: '12px 16px' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                                {h.detail?.is_rollback && (
                                                    <span style={{ fontSize: 11, color: '#c4b5fd', background: 'rgba(124,58,237,0.2)', padding: '2px 8px', borderRadius: 999, width: 'fit-content' }}>
                                                        Rollback
                                                    </span>
                                                )}
                                                {h.detail?.changed_fields && Object.entries(h.detail.changed_fields).length > 0 ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                                        {Object.entries(h.detail.changed_fields).slice(0, 3).map(([key, values]) => (
                                                            <div key={key} style={{ fontSize: 11, color: '#94a3b8' }}>
                                                                <strong style={{ color: '#e2e8f0' }}>{key}</strong>: {String(values.before)} → {String(values.after)}
                                                            </div>
                                                        ))}
                                                        {Object.entries(h.detail.changed_fields).length > 3 && (
                                                            <span style={{ fontSize: 11, color: '#64748b' }}>
                                                                +{Object.entries(h.detail.changed_fields).length - 3} alan daha
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <code style={{ background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: 4, fontSize: 11, color: '#64748b' }}>
                                                        {JSON.stringify(h.detail).slice(0, 80)}
                                                    </code>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleRollback(h.id)}
                                                    disabled={rollingBackId === h.id}
                                                    style={{
                                                        alignSelf: 'flex-start',
                                                        background: 'rgba(124,58,237,0.2)',
                                                        color: '#c4b5fd',
                                                        border: '1px solid rgba(124,58,237,0.35)',
                                                        borderRadius: 8,
                                                        padding: '4px 10px',
                                                        fontSize: 11,
                                                        cursor: rollingBackId === h.id ? 'not-allowed' : 'pointer',
                                                        opacity: rollingBackId === h.id ? 0.7 : 1,
                                                    }}
                                                >
                                                    {rollingBackId === h.id ? 'Geri alınıyor...' : 'Bu Kayda Geri Dön'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Toast */}
            {toast && (
                <div style={{
                    position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
                    background: toast.ok ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                    border: `1px solid ${toast.ok ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                    color: toast.ok ? '#34d399' : '#f87171',
                    padding: '12px 20px', borderRadius: 10, fontSize: 14, fontWeight: 500,
                    backdropFilter: 'blur(12px)', maxWidth: 380
                }}>
                    {toast.msg}
                </div>
            )}

            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </main>
    )
}
