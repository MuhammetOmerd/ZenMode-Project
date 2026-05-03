'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

const registerSchema = z.object({
    full_name: z.string().min(2, 'Ad soyad en az 2 karakter olmalı'),
    email: z.string().email('Geçerli bir email adresi girin'),
    password: z.string().min(6, 'Şifre en az 6 karakter olmalı'),
    confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
    message: 'Şifreler eşleşmiyor',
    path: ['confirmPassword'],
})

type RegisterForm = z.infer<typeof registerSchema>

export default function RegisterPage() {
    const router = useRouter()
    const { setAuth, isAuthenticated, _hasHydrated } = useAuthStore()
    const [error, setError] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false)

    // Redirect authenticated users — if onboarding done go to workspaces, else onboarding
    useEffect(() => {
        if (_hasHydrated && isAuthenticated) {
            const done = localStorage.getItem('zenteam-onboarding-done')
            router.replace(done ? '/workspaces' : '/onboarding')
        }
    }, [_hasHydrated, isAuthenticated, router])

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterForm>({
        resolver: zodResolver(registerSchema),
    })

    const onSubmit = async (data: RegisterForm) => {
        setIsLoading(true)
        setError(null)

        try {
            // Register user
            await authApi.register({
                email: data.email,
                password: data.password,
                full_name: data.full_name,
            })

            // Auto login after register
            const tokenResponse = await authApi.login(data.email, data.password)
            localStorage.setItem('token', tokenResponse.access_token)
            const user = await authApi.me()
            const normalizedUser = {
                ...user,
                preferences: user.preferences ?? undefined,
            }

            setAuth(tokenResponse.access_token, normalizedUser)

            // Yeni kullanıcı → onboarding'e gönder
            router.replace('/onboarding')
        } catch (err: any) {
            if (err.response?.data?.detail) {
                setError(err.response.data.detail)
            } else {
                setError('Bağlantı hatası. Backend sunucusunun çalıştığından emin olun.')
            }
        } finally {
            setIsLoading(false)
        }
    }

    // Show loading while hydrating or if already authenticated
    if (!_hasHydrated || isAuthenticated) {
        return (
            <main className="min-h-screen flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </main>
        )
    }

    return (
        <main className="min-h-screen flex items-center justify-center p-8">
            <div className="w-full max-w-md space-y-8">
                <div className="text-center">
                    <h1 className="text-3xl font-bold">Kayıt Ol</h1>
                    <p className="text-muted-foreground mt-2">Yeni bir ZenTeam hesabı oluşturun</p>
                </div>

                <div className="bg-secondary/50 p-8 rounded-lg border border-border">
                    {error && (
                        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-2">Ad Soyad</label>
                            <input
                                type="text"
                                {...register('full_name')}
                                className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                placeholder="John Doe"
                                disabled={isLoading}
                            />
                            {errors.full_name && (
                                <p className="mt-1 text-sm text-red-400">{errors.full_name.message}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Email</label>
                            <input
                                type="email"
                                {...register('email')}
                                className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                placeholder="email@example.com"
                                disabled={isLoading}
                            />
                            {errors.email && (
                                <p className="mt-1 text-sm text-red-400">{errors.email.message}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Şifre</label>
                            <input
                                type="password"
                                {...register('password')}
                                className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                placeholder="••••••••"
                                disabled={isLoading}
                            />
                            {errors.password && (
                                <p className="mt-1 text-sm text-red-400">{errors.password.message}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Şifre Tekrar</label>
                            <input
                                type="password"
                                {...register('confirmPassword')}
                                className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                placeholder="••••••••"
                                disabled={isLoading}
                            />
                            {errors.confirmPassword && (
                                <p className="mt-1 text-sm text-red-400">{errors.confirmPassword.message}</p>
                            )}
                        </div>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition disabled:opacity-50"
                        >
                            {isLoading ? 'Kayıt yapılıyor...' : 'Kayıt Ol'}
                        </button>
                    </form>

                    <p className="mt-4 text-center text-sm text-muted-foreground">
                        Zaten hesabınız var mı?{' '}
                        <Link href="/login" className="text-primary hover:underline">
                            Giriş Yap
                        </Link>
                    </p>
                </div>
            </div>
        </main>
    )
}
