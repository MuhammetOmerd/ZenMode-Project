'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    User, Lock, Bell, Shield, LogOut, Check, Loader2,
    ChevronRight, Trash2, Eye, EyeOff, Palette, Sun, Moon, Monitor,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { authApi } from '@/lib/api'

type Section = 'profile' | 'security' | 'notifications' | 'appearance' | 'account'
type ThemeMode = 'light' | 'dark' | 'system'

const SECTIONS: { id: Section; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; desc: string }[] = [
    { id: 'profile',       label: 'Profil',      icon: User,    desc: 'Ad, email ve avatar' },
    { id: 'security',      label: 'Güvenlik',    icon: Lock,    desc: 'Şifre değiştir' },
    { id: 'notifications', label: 'Bildirimler', icon: Bell,    desc: 'Email ve push tercihleri' },
    { id: 'appearance',    label: 'Görünüm',     icon: Palette, desc: 'Tema ve renk tercihleri' },
    { id: 'account',       label: 'Hesap',       icon: Shield,  desc: 'Oturum ve hesap silme' },
]

export default function SettingsPage() {
    const { user, logout } = useAuthStore()
    const router = useRouter()

    const [activeSection, setActiveSection] = useState<Section>('profile')

    // Profile
    const [profile, setProfile]     = useState({ full_name: user?.full_name ?? '', email: user?.email ?? '' })
    const [profileSaving, setProfileSaving] = useState(false)
    const [profileSaved,  setProfileSaved]  = useState(false)

    // Password
    const [showPw, setShowPw]         = useState({ current: false, new: false, confirm: false })
    const [password, setPassword]     = useState({ current: '', new: '', confirm: '' })
    const [pwSaving, setPwSaving]     = useState(false)
    const [pwSaved,  setPwSaved]      = useState(false)
    const [pwError,  setPwError]      = useState('')

    // Theme
    const [theme, setTheme] = useState<ThemeMode>('light')
    const [themeSaved, setThemeSaved] = useState(false)

    useEffect(() => {
        const saved = (localStorage.getItem('zenteam-theme') as ThemeMode) || 'light'
        setTheme(saved)
    }, [])

    const applyTheme = (mode: ThemeMode) => {
        setTheme(mode)
        localStorage.setItem('zenteam-theme', mode)
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        const isDark = mode === 'dark' || (mode === 'system' && prefersDark)
        document.documentElement.classList.toggle('dark', isDark)
        setThemeSaved(true)
        setTimeout(() => setThemeSaved(false), 2000)
    }

    // Notifications
    const [notifs, setNotifs] = useState({
        email_tasks:   true,
        email_reports: true,
        email_badges:  false,
        push_tasks:    false,
        push_reports:  true,
    })
    const [notifSaved, setNotifSaved] = useState(false)

    // ── Handlers ────────────────────────────────────────────────────
    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault()
        setProfileSaving(true)
        try {
            await authApi.updateProfile({ full_name: profile.full_name })
            setProfileSaved(true)
            setTimeout(() => setProfileSaved(false), 2500)
        } finally {
            setProfileSaving(false)
        }
    }

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault()
        setPwError('')
        if (password.new.length < 8)           { setPwError('Şifre en az 8 karakter olmalı'); return }
        if (password.new !== password.confirm)  { setPwError('Yeni şifreler eşleşmiyor'); return }
        if (!password.current)                  { setPwError('Mevcut şifrenizi girin'); return }
        setPwSaving(true)
        try {
            await authApi.updatePassword({ current_password: password.current, new_password: password.new })
            setPwSaved(true)
            setPassword({ current: '', new: '', confirm: '' })
            setTimeout(() => setPwSaved(false), 2500)
        } catch (error: any) {
            setPwError(error.response?.data?.detail || 'Şifre güncellenemedi, lütfen mevcut şifrenizi kontrol edin.')
        } finally {
            setPwSaving(false)
        }
    }

    const handleSaveNotifs = async () => {
        setNotifSaved(true)
        setTimeout(() => setNotifSaved(false), 2000)
    }

    const handleLogout = () => {
        logout()
        router.push('/')
    }

    // ── Input helper ────────────────────────────────────────────────
    const Input = ({
        label, type = 'text', value, onChange, placeholder, disabled,
        rightEl,
    }: {
        label: string
        type?: string
        value: string
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
        placeholder?: string
        disabled?: boolean
        rightEl?: React.ReactNode
    }) => (
        <div>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 block">{label}</label>
            <div className="relative">
                <input
                    type={type}
                    value={value}
                    onChange={onChange}
                    placeholder={placeholder}
                    disabled={disabled}
                    className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder-zinc-500 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors pr-10"
                />
                {rightEl && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightEl}</div>
                )}
            </div>
        </div>
    )

    const SaveButton = ({
        saving, saved, disabled, children,
    }: {
        saving: boolean
        saved: boolean
        disabled?: boolean
        children?: React.ReactNode
    }) => (
        <button
            type="submit"
            disabled={saving || disabled}
            className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-500 disabled:opacity-60 transition-all"
        >
            {saving ? (
                <Loader2 size={14} className="animate-spin" />
            ) : saved ? (
                <><Check size={14} /> Kaydedildi</>
            ) : (
                children ?? 'Kaydet'
            )}
        </button>
    )

    return (
        <div className="max-w-3xl space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Ayarlar</h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">Hesap ve uygulama tercihlerini yönet</p>
            </div>

            <div className="flex gap-6 items-start">
                {/* Sidebar nav */}
                <nav className="w-44 shrink-0 space-y-1">
                    {SECTIONS.map((s) => (
                        <button
                            key={s.id}
                            onClick={() => setActiveSection(s.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all ${
                                activeSection === s.id
                                    ? 'bg-primary text-primary-foreground font-medium shadow-sm'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <s.icon size={14} />
                            <span className="flex-1 text-left">{s.label}</span>
                            {activeSection === s.id && <ChevronRight size={12} className="opacity-60" />}
                        </button>
                    ))}
                </nav>

                {/* Content panel */}
                <div className="flex-1 min-w-0">
                    {/* ── Profile ──────────────────────────────── */}
                    {activeSection === 'profile' && (
                        <div className="bg-secondary/50 rounded-2xl border border-border p-6">
                            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-5">Profil Bilgileri</h2>

                            {/* Avatar row */}
                            <div className="flex items-center gap-4 mb-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500/30 to-violet-500/30 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xl font-bold text-slate-900 dark:text-slate-100 shrink-0">
                                    {profile.full_name?.[0]?.toUpperCase() ??
                                     profile.email?.[0]?.toUpperCase() ?? '?'}
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                        {profile.full_name || 'İsim yok'}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">{profile.email}</p>
                                </div>
                            </div>

                            <form onSubmit={handleSaveProfile} className="space-y-4">
                                <Input
                                    label="Ad Soyad"
                                    value={profile.full_name}
                                    onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))}
                                    placeholder="Adınız Soyadınız"
                                />
                                <Input
                                    label="Email"
                                    type="email"
                                    value={profile.email}
                                    onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                                    placeholder="email@ornek.com"
                                />
                                <SaveButton saving={profileSaving} saved={profileSaved}>
                                    Değişiklikleri Kaydet
                                </SaveButton>
                            </form>
                        </div>
                    )}

                    {/* ── Security ──────────────────────────────── */}
                    {activeSection === 'security' && (
                        <div className="bg-secondary/50 rounded-2xl border border-border p-6">
                            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-5">Şifre Değiştir</h2>

                            <form onSubmit={handleChangePassword} className="space-y-4">
                                {(
                                    [
                                        { key: 'current', label: 'Mevcut Şifre', placeholder: '••••••••' },
                                        { key: 'new',     label: 'Yeni Şifre',   placeholder: 'En az 8 karakter' },
                                        { key: 'confirm', label: 'Yeni Şifre (Tekrar)', placeholder: '••••••••' },
                                    ] as { key: keyof typeof showPw; label: string; placeholder: string }[]
                                ).map((f) => (
                                    <Input
                                        key={f.key}
                                        label={f.label}
                                        type={showPw[f.key] ? 'text' : 'password'}
                                        value={password[f.key]}
                                        onChange={(e) =>
                                            setPassword((p) => ({ ...p, [f.key]: e.target.value }))
                                        }
                                        placeholder={f.placeholder}
                                        rightEl={
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowPw((p) => ({ ...p, [f.key]: !p[f.key] }))
                                                }
                                                className="text-slate-500 hover:text-slate-600 transition-colors"
                                            >
                                                {showPw[f.key] ? <EyeOff size={14} /> : <Eye size={14} />}
                                            </button>
                                        }
                                    />
                                ))}

                                {pwError && (
                                    <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                                        {pwError}
                                    </p>
                                )}

                                <SaveButton
                                    saving={pwSaving}
                                    saved={pwSaved}
                                    disabled={!password.current || !password.new || !password.confirm}
                                >
                                    Şifreyi Güncelle
                                </SaveButton>
                            </form>
                        </div>
                    )}

                    {/* ── Notifications ──────────────────────────────── */}
                    {activeSection === 'notifications' && (
                        <div className="bg-secondary/50 rounded-2xl border border-border p-6">
                            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-5">
                                Bildirim Tercihleri
                            </h2>

                            <div className="space-y-3 mb-6">
                                {(
                                    [
                                        {
                                            key: 'email_tasks',
                                            label: 'Görev Atamaları',
                                            desc: 'Yeni görev atandığında email al',
                                            tag: 'Email',
                                        },
                                        {
                                            key: 'email_reports',
                                            label: 'Günlük Rapor Hatırlatması',
                                            desc: 'Her gün saat 17:00\'de hatırlatma',
                                            tag: 'Email',
                                        },
                                        {
                                            key: 'email_badges',
                                            label: 'Rozet Kazanımları',
                                            desc: 'Yeni rozet kazandığında bildirim al',
                                            tag: 'Email',
                                        },
                                        {
                                            key: 'push_tasks',
                                            label: 'Anlık Görev Bildirimleri',
                                            desc: 'Tarayıcı push bildirimi olarak al',
                                            tag: 'Push',
                                        },
                                        {
                                            key: 'push_reports',
                                            label: 'Rapor Başarı Bildirimleri',
                                            desc: 'Rapor onaylandığında push al',
                                            tag: 'Push',
                                        },
                                    ] as {
                                        key: keyof typeof notifs
                                        label: string
                                        desc: string
                                        tag: string
                                    }[]
                                ).map((item) => (
                                    <div
                                        key={item.key}
                                        className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-white/15 transition-colors"
                                    >
                                        <div className="flex items-start gap-3">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                                        {item.label}
                                                    </p>
                                                    <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded border border-slate-200 dark:border-slate-600">
                                                        {item.tag}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() =>
                                                setNotifs((p) => ({ ...p, [item.key]: !p[item.key] }))
                                            }
                                            className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${
                                                notifs[item.key] ? 'bg-violet-600' : 'bg-slate-100'
                                            }`}
                                        >
                                            <div
                                                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                                                    notifs[item.key] ? 'translate-x-5' : 'translate-x-0.5'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={handleSaveNotifs}
                                className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-500 transition-all"
                            >
                                {notifSaved ? <><Check size={14} /> Kaydedildi</> : 'Tercihleri Kaydet'}
                            </button>
                        </div>
                    )}

                    {/* ── Appearance ──────────────────────────────── */}
                    {activeSection === 'appearance' && (
                        <div className="bg-secondary/50 rounded-2xl border border-border p-6">
                            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">Tema</h2>
                            <p className="text-xs text-slate-500 mb-5">Uygulama görünümünü seç</p>

                            <div className="grid grid-cols-3 gap-3 mb-6">
                                {(
                                    [
                                        { mode: 'light',  label: 'Açık',   icon: Sun,     preview: 'bg-white border-slate-200' },
                                        { mode: 'dark',   label: 'Koyu',   icon: Moon,    preview: 'bg-slate-900 border-slate-700' },
                                        { mode: 'system', label: 'Sistem', icon: Monitor, preview: 'bg-gradient-to-br from-white to-slate-900 border-slate-400' },
                                    ] as { mode: ThemeMode; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; preview: string }[]
                                ).map((opt) => (
                                    <button
                                        key={opt.mode}
                                        onClick={() => applyTheme(opt.mode)}
                                        className={`flex flex-col items-center gap-2.5 p-4 rounded-xl border-2 transition-all ${
                                            theme === opt.mode
                                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                    >
                                        <div className={`w-10 h-8 rounded-lg border ${opt.preview}`} />
                                        <div className="flex items-center gap-1.5">
                                            <opt.icon size={12} className={theme === opt.mode ? 'text-blue-600' : 'text-slate-500'} />
                                            <span className={`text-xs font-medium ${theme === opt.mode ? 'text-blue-600' : 'text-slate-600 dark:text-slate-400'}`}>
                                                {opt.label}
                                            </span>
                                        </div>
                                        {theme === opt.mode && (
                                            <Check size={12} className="text-blue-600" />
                                        )}
                                    </button>
                                ))}
                            </div>

                            {themeSaved && (
                                <p className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-2">
                                    <Check size={12} /> Tema uygulandı
                                </p>
                            )}
                        </div>
                    )}

                    {/* ── Account ──────────────────────────────── */}
                    {activeSection === 'account' && (
                        <div className="space-y-4">
                            {/* Logout */}
                            <div className="bg-secondary/50 rounded-2xl border border-border p-6">
                                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                                    Oturum Yönetimi
                                </h2>
                                <p className="text-xs text-slate-500 mb-4">
                                    Tüm cihazlardan güvenli çıkış yap
                                </p>
                                <button
                                    onClick={handleLogout}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-sm font-medium hover:bg-slate-300 dark:hover:bg-slate-600 transition-all"
                                >
                                    <LogOut size={14} />
                                    Çıkış Yap
                                </button>
                            </div>

                            {/* Danger zone */}
                            <div className="bg-red-500/5 rounded-2xl border border-red-200 p-6">
                                <h2 className="text-base font-semibold text-red-600 mb-1">
                                    Tehlikeli Bölge
                                </h2>
                                <p className="text-xs text-slate-500 mb-4">
                                    Bu işlem geri alınamaz. Tüm verileriniz kalıcı olarak silinir.
                                </p>
                                <button
                                    onClick={() => alert('Bu özellik henüz aktif değil.')}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-red-50 border border-red-500/30 text-red-600 rounded-xl text-sm font-medium hover:bg-red-500/20 transition-all"
                                >
                                    <Trash2 size={14} />
                                    Hesabı Sil
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
