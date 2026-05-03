'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/stores/auth-store'
import { authApi } from '@/lib/api'

// Public routes - accessible without authentication
const publicRoutes = ['/', '/login', '/register', '/onboarding']

// Auth only routes - if logged in, redirect to /workspaces
const authOnlyRoutes = ['/', '/login', '/register']

// Admin routes have their own auth system (admin-store) — bypass normal auth
const isAdminRoute = (path: string) => path.startsWith('/admin')

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter()
    const pathname = usePathname()
    const { isAuthenticated, setAuth, logout, _hasHydrated, token } = useAuthStore()
    const [isVerifying, setIsVerifying] = useState(true)

    // Wait for hydration and verify token
    useEffect(() => {
        if (!_hasHydrated) return

        const verifyAuth = async () => {
            const storedToken = token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null)

            // Token yoksa direkt bitir — API çağrısı yapma
            if (!storedToken) {
                setIsVerifying(false)
                return
            }

            try {
                const user = await authApi.me()
                const normalizedUser = {
                    ...user,
                    preferences: user.preferences ?? undefined,
                }
                setAuth(storedToken, normalizedUser)
            } catch (error) {
                // Token invalid - clear everything
                logout()
            }

            setIsVerifying(false)
        }

        verifyAuth()
    }, [_hasHydrated])

    // Handle redirects after verification
    useEffect(() => {
        if (!_hasHydrated || isVerifying) return

        // Admin routes manage their own auth — skip normal redirect
        if (isAdminRoute(pathname)) return

        const isPublic = publicRoutes.includes(pathname)
        const isAuthOnly = authOnlyRoutes.includes(pathname)

        // If not authenticated and trying to access protected route
        if (!isAuthenticated && !isPublic) {
            router.replace('/login')
            return
        }

        // If authenticated and on auth-only routes (landing/login/register), go to dashboard
        if (isAuthenticated && isAuthOnly) {
            router.replace('/workspaces')
            return
        }
    }, [isAuthenticated, pathname, _hasHydrated, isVerifying, router])

    // Hydration bekleniyor — kısa loading göster
    if (!_hasHydrated) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
            </div>
        )
    }

    // Token doğrulanıyor ama public veya admin sayfadaysa direkt göster (bekleme yok)
    const isPublic = publicRoutes.includes(pathname)
    if (isVerifying && (isPublic || isAdminRoute(pathname))) {
        return <>{children}</>
    }

    // Protected route'ta token doğrulanıyor — loading göster
    if (isVerifying) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="text-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
                    <p className="mt-2 text-muted-foreground">Yükleniyor...</p>
                </div>
            </div>
        )
    }

    return <>{children}</>
}

