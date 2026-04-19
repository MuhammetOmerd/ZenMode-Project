'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authApi, teamsApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import {
    Sparkles, Building2, Users, CheckSquare, ArrowRight,
    ArrowLeft, Loader2, Check, Briefcase, Code, Heart,
    GraduationCap, ShoppingCart, MoreHorizontal, UserPlus,
    ChevronRight, Zap
} from 'lucide-react'

// ─── Constants ───────────────────────────────────────────────────────────────

const INDUSTRIES = [
    { id: 'software', label: 'Yazılım / Teknoloji', icon: Code },
    { id: 'finance', label: 'Finans', icon: Briefcase },
    { id: 'health', label: 'Sağlık', icon: Heart },
    { id: 'education', label: 'Eğitim', icon: GraduationCap },
    { id: 'ecommerce', label: 'E-ticaret', icon: ShoppingCart },
    { id: 'other', label: 'Diğer', icon: MoreHorizontal },
]

const TEAM_SIZES = ['1-5 kişi', '6-15 kişi', '16-50 kişi', '50+ kişi']

const AVATAR_COLORS = [
    { id: 'blue', bg: 'bg-blue-500', label: 'Mavi' },
    { id: 'violet', bg: 'bg-violet-500', label: 'Mor' },
    { id: 'emerald', bg: 'bg-emerald-500', label: 'Yeşil' },
    { id: 'rose', bg: 'bg-rose-500', label: 'Kırmızı' },
    { id: 'amber', bg: 'bg-amber-500', label: 'Sarı' },
    { id: 'cyan', bg: 'bg-cyan-500', label: 'Turkuaz' },
]

const ROLES = [
    { id: 'manager', label: 'Yönetici / Lider' },
    { id: 'developer', label: 'Geliştirici' },
    { id: 'designer', label: 'Tasarımcı' },
    { id: 'analyst', label: 'Analist' },
    { id: 'other', label: 'Diğer' },
]

const TOTAL_STEPS = 4

// ─── Step Progress Bar ────────────────────────────────────────────────────────

function StepBar({ current }: { current: number }) {
    return (
        <div className="flex items-center gap-2 mb-8">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
                <div key={i} className="flex items-center gap-2 flex-1">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all duration-300 ${
                        i < current
                            ? 'bg-violet-600 text-white'
                            : i === current
                            ? 'bg-violet-600 text-white ring-4 ring-violet-100 dark:ring-violet-900/40'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                    }`}>
                        {i < current ? <Check size={12} /> : i + 1}
                    </div>
                    {i < TOTAL_STEPS - 1 && (
                        <div className={`h-0.5 flex-1 rounded transition-all duration-300 ${
                            i < current ? 'bg-violet-600' : 'bg-slate-200 dark:bg-slate-700'
                        }`} />
                    )}
                </div>
            ))}
        </div>
    )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function OnboardingPage() {
    const router = useRouter()
    const { user, updateUser } = useAuthStore()
    const [step, setStep] = useState(0)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    // Form state
    const [avatarColor, setAvatarColor] = useState('blue')
    const [role, setRole] = useState('developer')
    const [workspaceName, setWorkspaceName] = useState('')
    const [industry, setIndustry] = useState('software')
    const [teamSize, setTeamSize] = useState(TEAM_SIZES[0])
    const [inviteEmails, setInviteEmails] = useState('')
    const [createdWorkspaceId, setCreatedWorkspaceId] = useState('')

    const displayName = user?.full_name?.split(' ')[0] || 'Kullanıcı'
    const colorObj = AVATAR_COLORS.find(c => c.id === avatarColor) || AVATAR_COLORS[0]
    const initials = user?.full_name
        ? user.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
        : 'ZT'

    // ── Step handlers ──────────────────────────────────────────────────────

    const handleStep0Next = async () => {
        // Save profile preferences (avatar color, role)
        setLoading(true)
        setError('')
        try {
            await authApi.updateProfile({
                preferences: { avatarColor, role }
            })
            updateUser({ preferences: { avatarColor, role } } as any)
            setStep(1)
        } catch {
            setError('Profil kaydedilemedi. Tekrar dene.')
        } finally {
            setLoading(false)
        }
    }

    const handleStep1Next = async () => {
        if (!workspaceName.trim()) {
            setError('Çalışma alanı adı boş olamaz.')
            return
        }
        setLoading(true)
        setError('')
        try {
            const industryLabel = INDUSTRIES.find(i => i.id === industry)?.label || industry
            const team = await teamsApi.create({
                name: workspaceName.trim(),
                description: `${industryLabel} — ${teamSize}`,
                industry: industryLabel,
            })
            setCreatedWorkspaceId(team.id)
            setStep(2)
        } catch {
            setError('Çalışma alanı oluşturulamadı. Tekrar dene.')
        } finally {
            setLoading(false)
        }
    }

    const handleStep2Next = async () => {
        // Invite members (optional step — skip if empty)
        if (inviteEmails.trim() && createdWorkspaceId) {
            setLoading(true)
            setError('')
            const emails = inviteEmails
                .split(/[\n,;]/)
                .map(e => e.trim())
                .filter(e => e.includes('@'))

            let failCount = 0
            for (const email of emails) {
                try {
                    await teamsApi.addMember(createdWorkspaceId, { email, role: 'member' })
                } catch {
                    failCount++
                }
            }
            setLoading(false)
            if (failCount > 0 && failCount === emails.length) {
                setError('Davetler gönderilemedi ama devam edebilirsin.')
                setTimeout(() => { setError(''); setStep(3) }, 1500)
                return
            }
        }
        setStep(3)
    }

    const handleFinish = async () => {
        // Mark onboarding as completed
        setLoading(true)
        try {
            await authApi.updateProfile({
                preferences: { avatarColor, role, onboarding_completed: true }
            })
            // Set flag in localStorage so AuthProvider knows
            localStorage.setItem('zenteam-onboarding-done', 'true')
        } catch { /* non-blocking */ } finally {
            setLoading(false)
        }

        if (createdWorkspaceId) {
            router.replace(`/w/${createdWorkspaceId}/dashboard`)
        } else {
            router.replace('/workspaces')
        }
    }

    // ── Render ────────────────────────────────────────────────────────────

    return (
        <main className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center p-4">
            <div className="w-full max-w-lg">

                {/* Logo */}
                <div className="flex items-center gap-3 mb-8 justify-center">
                    <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center shadow">
                        <span className="text-white font-bold text-base">Z</span>
                    </div>
                    <span className="font-bold text-xl text-slate-800 dark:text-slate-100">ZenTeam</span>
                </div>

                {/* Card */}
                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8">
                    <StepBar current={step} />

                    {/* Error */}
                    {error && (
                        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    {/* ── Step 0: Profil ── */}
                    {step === 0 && (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                                    Merhaba, {displayName}! 👋
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
                                    Önce profilini kişiselleştirelim.
                                </p>
                            </div>

                            {/* Avatar preview */}
                            <div className="flex items-center gap-4">
                                <div className={`w-16 h-16 rounded-2xl ${colorObj.bg} flex items-center justify-center shadow-lg`}>
                                    <span className="text-white font-bold text-xl">{initials}</span>
                                </div>
                                <div>
                                    <p className="font-semibold text-slate-800 dark:text-slate-100">{user?.full_name}</p>
                                    <p className="text-sm text-slate-400">{user?.email}</p>
                                </div>
                            </div>

                            {/* Avatar color */}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                    Avatar rengi
                                </label>
                                <div className="flex gap-2 flex-wrap">
                                    {AVATAR_COLORS.map(c => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => setAvatarColor(c.id)}
                                            className={`w-9 h-9 rounded-xl ${c.bg} transition-all ${
                                                avatarColor === c.id
                                                    ? 'ring-2 ring-offset-2 ring-slate-400 scale-110'
                                                    : 'opacity-60 hover:opacity-90'
                                            }`}
                                            title={c.label}
                                        />
                                    ))}
                                </div>
                            </div>

                            {/* Role */}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                    Rolün nedir?
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {ROLES.map(r => (
                                        <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => setRole(r.id)}
                                            className={`px-3 py-2.5 rounded-xl text-sm font-medium border transition-all text-left ${
                                                role === r.id
                                                    ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-400 text-blue-700 dark:text-blue-300'
                                                    : 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                                            }`}
                                        >
                                            {r.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <button
                                onClick={handleStep0Next}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-semibold transition disabled:opacity-50"
                            >
                                {loading ? <Loader2 size={18} className="animate-spin" /> : (
                                    <><span>Devam Et</span><ArrowRight size={18} /></>
                                )}
                            </button>
                        </div>
                    )}

                    {/* ── Step 1: Workspace ── */}
                    {step === 1 && (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                                    Çalışma Alanı Oluştur 🏢
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
                                    Takımın için bir alan oluştur.
                                </p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Çalışma alanı adı
                                </label>
                                <input
                                    type="text"
                                    value={workspaceName}
                                    onChange={e => { setWorkspaceName(e.target.value); setError('') }}
                                    placeholder="Ör. ZenTeam Backend Ekibi"
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                    Sektör
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {INDUSTRIES.map(ind => {
                                        const Icon = ind.icon
                                        return (
                                            <button
                                                key={ind.id}
                                                type="button"
                                                onClick={() => setIndustry(ind.id)}
                                                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium border transition-all ${
                                                    industry === ind.id
                                                        ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-400 text-blue-700 dark:text-blue-300'
                                                        : 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                                                }`}
                                            >
                                                <Icon size={15} />
                                                <span>{ind.label}</span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                    Ekip büyüklüğü
                                </label>
                                <div className="flex gap-2 flex-wrap">
                                    {TEAM_SIZES.map(s => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => setTeamSize(s)}
                                            className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                                                teamSize === s
                                                    ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-400 text-blue-700 dark:text-blue-300'
                                                    : 'border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                                            }`}
                                        >
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setStep(0)}
                                    className="flex items-center gap-1 px-4 py-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                                >
                                    <ArrowLeft size={16} /> Geri
                                </button>
                                <button
                                    onClick={handleStep1Next}
                                    disabled={loading}
                                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-semibold transition disabled:opacity-50"
                                >
                                    {loading ? <Loader2 size={18} className="animate-spin" /> : (
                                        <><span>Oluştur</span><ArrowRight size={18} /></>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ── Step 2: Davet ── */}
                    {step === 2 && (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                                    Takımını Davet Et 👥
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
                                    İsteğe bağlı — daha sonra da ekleyebilirsin.
                                </p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Email adresleri
                                </label>
                                <textarea
                                    value={inviteEmails}
                                    onChange={e => setInviteEmails(e.target.value)}
                                    placeholder="ali@ornek.com&#10;ayse@ornek.com&#10;mehmet@ornek.com"
                                    rows={4}
                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition resize-none text-sm"
                                />
                                <p className="mt-1 text-xs text-slate-400">
                                    Her satıra bir email, ya da virgülle ayır.
                                </p>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setStep(1)}
                                    className="flex items-center gap-1 px-4 py-3 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                                >
                                    <ArrowLeft size={16} /> Geri
                                </button>
                                <button
                                    onClick={handleStep2Next}
                                    disabled={loading}
                                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-semibold transition disabled:opacity-50"
                                >
                                    {loading ? <Loader2 size={18} className="animate-spin" /> : (
                                        <><UserPlus size={18} /><span>Davet Gönder</span></>
                                    )}
                                </button>
                            </div>

                            <button
                                onClick={() => setStep(3)}
                                className="w-full text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition flex items-center justify-center gap-1"
                            >
                                Şimdi atla <ChevronRight size={14} />
                            </button>
                        </div>
                    )}

                    {/* ── Step 3: Hazır ── */}
                    {step === 3 && (
                        <div className="space-y-6 text-center">
                            <div className="flex justify-center">
                                <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                    <Zap size={36} className="text-green-600 dark:text-green-400" />
                                </div>
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                                    Hazırsın! 🎉
                                </h2>
                                <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{workspaceName || 'Çalışma alanın'}</span> oluşturuldu.
                                    AI destekli takım yönetimine hoş geldin.
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-left">
                                {[
                                    { icon: CheckSquare, label: 'AI Görev Ataması', desc: 'Skill bazlı atama' },
                                    { icon: Sparkles, label: 'Yetenek Ağacı', desc: 'Seviye atlama' },
                                    { icon: Users, label: 'Sağlık Matrisi', desc: 'Takım refahı' },
                                    { icon: Building2, label: 'Sprint Planlama', desc: 'Agile board' },
                                ].map(item => {
                                    const Icon = item.icon
                                    return (
                                        <div key={item.label} className="flex items-start gap-2.5 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-xl">
                                            <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center shrink-0">
                                                <Icon size={14} className="text-blue-600 dark:text-blue-400" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{item.label}</p>
                                                <p className="text-xs text-slate-400">{item.desc}</p>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            <button
                                onClick={handleFinish}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 py-3.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-semibold transition disabled:opacity-50 text-base"
                            >
                                {loading ? <Loader2 size={18} className="animate-spin" /> : (
                                    <><Zap size={18} /><span>Dashboard'a Git</span></>
                                )}
                            </button>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <p className="text-center text-xs text-slate-400 mt-4">
                    Adım {step + 1} / {TOTAL_STEPS} — Bu bilgileri daha sonra Ayarlar'dan değiştirebilirsin.
                </p>
            </div>
        </main>
    )
}
