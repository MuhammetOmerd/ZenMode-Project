'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuthStore } from '@/stores/auth-store'
import { authApi } from '@/lib/api'

// Public routes that don't require authentication
const publicRoutes = ['/login', '/register']

// Routes that should redirect to dashboard if already authenticated
const authRoutes = ['/login', '/register']

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter()
    const pathname = usePathname()
    const { isAuthenticated, setAuth, logout } = useAuthStore()
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        const checkAuth = async () => {
            // Only run on client side
            if (typeof window === 'undefined') {
                setIsLoading(false)
                return
            }

            const storedToken = localStorage.getItem('token')

            if (storedToken && !isAuthenticated) {
                try {
                    const user = await authApi.me()
                    setAuth(storedToken, user)
                } catch (error) {
                    // Token invalid, clear it
                    localStorage.removeItem('token')
                    logout()
                }
            }

            setIsLoading(false)
        }

        checkAuth()
    }, []) // Run only once on mount

    useEffect(() => {
        if (!isLoading) {
            const isPublicRoute = publicRoutes.includes(pathname)
            const isAuthRoute = authRoutes.includes(pathname)

            // Redirect to login if not authenticated and trying to access protected route
            if (!isAuthenticated && !isPublicRoute) {
                router.push('/login')
            }

            // Redirect to dashboard if authenticated and trying to access auth routes
            if (isAuthenticated && isAuthRoute) {
                router.push('/')
            }
        }
    }, [isAuthenticated, pathname, router, isLoading])

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
                    <p className="mt-2 text-muted-foreground">Yükleniyor...</p>
                </div>
            </div>
        )
    }

    return <>{children}</>
}
