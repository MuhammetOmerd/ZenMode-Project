'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { authApi } from '@/lib/api'
import { useAdminStore } from '@/stores/admin-store'

const loginSchema = z.object({
    email: z.string().email('Gecerli bir email adresi girin'),
    password: z.string().min(6, 'Sifre en az 6 karakter olmalÄ±'),
})

type LoginForm = z.infer<typeof loginSchema>

export default function AdminLoginPage() {
    const router = useRouter()
    const { setAdminAuth, isAdminAuthenticated, _hasHydrated } = useAdminStore()
    const [error, setError] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false)

    useEffect(() => {
        if (_hasHydrated && isAdminAuthenticated) {
            router.replace('/admin/dashboard')
        }
    }, [_hasHydrated, isAdminAuthenticated, router])

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginForm>({
        resolver: zodResolver(loginSchema),
    })

    const onSubmit = async (data: LoginForm) => {
        setIsLoading(true)
        setError(null)

        try {
            // 1. Login via existing endpoint
            const tokenResponse = await authApi.login(data.email, data.password)

            // 2. Get user info with the new token
            const user = await authApi.me(tokenResponse.access_token)

            // 3. Check superuser status
            if (!user.is_superuser) {
                setError('Bu hesap admin yetkisine sahip degil.')
                return
            }

            // 4. Save admin session
            setAdminAuth(tokenResponse.access_token, {
                id: user.id,
                email: user.email,
                full_name: user.full_name,
                is_superuser: true,
            })

            router.replace('/admin/dashboard')
        } catch (err: any) {
            if (err.response?.status === 401) {
                setError('Email veya sifre hatalÄ±')
            } else if (err.response?.data?.detail) {
                setError(err.response.data.detail)
            } else {
                setError('BaglantÄ± hatasÄ±. Backend sunucusunun calÄ±stÄ±gÄ±ndan emin olun.')
            }
        } finally {
            setIsLoading(false)
        }
    }

    if (!_hasHydrated || isAdminAuthenticated) {
        return (
            <main className="min-h-screen flex items-center justify-center bg-[#09090b]">
                <div className="w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full animate-spin"></div>
            </main>
        )
    }

    return (
        <main className="min-h-screen flex items-center justify-center p-8 bg-[#09090b] relative overflow-hidden">
            {/* Background glow effects */}
            <div className="absolute top-1/4 -left-32 w-96 h-96 bg-violet-600/10 rounded-full blur-[128px] pointer-events-none" />
            <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-purple-600/10 rounded-full blur-[128px] pointer-events-none" />

            <div className="w-full max-w-md space-y-8 relative z-10">
                {/* Header */}
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 shadow-2xl shadow-violet-500/30 mx-auto">
                        <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-white">Admin Paneli</h1>
                        <p className="text-sm text-white/40 mt-1">Yonetim paneline erismek icin giris yapÄ±n</p>
                    </div>
                </div>

                {/* Form Card */}
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] backdrop-blur-xl p-8 shadow-2xl shadow-black/40">
                    {error && (
                        <div className="mb-6 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2.5">
                            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                            </svg>
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                        <div>
                            <label className="block text-xs font-medium text-white/50 mb-2 uppercase tracking-wider">Email</label>
                            <input
                                type="email"
                                {...register('email')}
                                className="w-full p-3.5 bg-white/[0.03] border border-white/[0.08] rounded-xl text-white placeholder-white/20 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500/30 transition-all"
                                placeholder="admin@zenteam.com"
                                disabled={isLoading}
                                id="admin-email"
                            />
                            {errors.email && (
                                <p className="mt-1.5 text-xs text-red-400">{errors.email.message}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-white/50 mb-2 uppercase tracking-wider">Sifre</label>
                            <input
                                type="password"
                                {...register('password')}
                                className="w-full p-3.5 bg-white/[0.03] border border-white/[0.08] rounded-xl text-white placeholder-white/20 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500/30 transition-all"
                                placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                                disabled={isLoading}
                                id="admin-password"
                            />
                            {errors.password && (
                                <p className="mt-1.5 text-xs text-red-400">{errors.password.message}</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            id="admin-login-btn"
                            className="w-full py-3.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-semibold text-sm hover:from-violet-500 hover:to-purple-500 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-violet-500/20 hover:shadow-violet-500/30 active:scale-[0.98]"
                        >
                            {isLoading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    Giris yapÄ±lÄ±yor...
                                </span>
                            ) : (
                                'Admin Girisi'
                            )}
                        </button>
                    </form>
                </div>

                {/* Footer */}
                <p className="text-center text-xs text-white/20">
                    Bu panel yalnizca yetkili yoneticiler icindir.
                </p>
            </div>
        </main>
    )
}

