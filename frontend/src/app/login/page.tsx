'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
//ilgi cekici yorum satiri
const loginSchema = z.object({
    email: z.string().email('Geçerli bir email adresi girin'),
    password: z.string().min(6, 'Şifre en az 6 karakter olmalı'),
})

type LoginForm = z.infer<typeof loginSchema>

export default function LoginPage() {
    const router = useRouter()
    const { setAuth, isAuthenticated, _hasHydrated } = useAuthStore()
    const [error, setError] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(false)

    // Redirect authenticated users immediately
    useEffect(() => {
        if (_hasHydrated && isAuthenticated) {
            router.replace('/workspaces')
        }
    }, [_hasHydrated, isAuthenticated, router])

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
            // Login and get token
            const tokenResponse = await authApi.login(data.email, data.password)

            // Pass token directly — avoids writing to localStorage before setAuth
            const user = await authApi.me(tokenResponse.access_token)
            const normalizedUser = {
                ...user,
                preferences: user.preferences ?? undefined,
            }

            // Save to store (also persists to localStorage)
            setAuth(tokenResponse.access_token, normalizedUser)

            // Redirect: if onboarding not done, send there first
            const onboardingDone = normalizedUser.preferences?.onboarding_completed
            router.replace(onboardingDone ? '/workspaces' : '/onboarding')
        } catch (err: any) {
            if (err.response?.status === 401) {
                setError('Email veya şifre hatalı')
            } else if (err.response?.data?.detail) {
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
                    <h1 className="text-3xl font-bold">Giriş Yap</h1>
                    <p className="text-muted-foreground mt-2">ZenTeam hesabınıza giriş yapın</p>
                </div>

                <div className="bg-secondary/50 p-8 rounded-lg border border-border">
                    {error && (
                        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition disabled:opacity-50"
                        >
                            {isLoading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
                        </button>
                    </form>

                    <p className="mt-4 text-center text-sm text-muted-foreground">
                        Hesabınız yok mu?{' '}
                        <Link href="/register" className="text-primary hover:underline">
                            Kayıt Ol
                        </Link>
                    </p>
                </div>
            </div>
        </main>
    )
}

