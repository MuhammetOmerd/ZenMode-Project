'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useAdminStore } from '@/stores/admin-store'

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const router = useRouter()
    const pathname = usePathname()
    const { isAdminAuthenticated, _hasHydrated, adminLogout } = useAdminStore()

    useEffect(() => {
        // Only redirect from dashboard pages, not the login page
        if (_hasHydrated && !isAdminAuthenticated) {
            const isLoginPage = window.location.pathname === '/admin/login'
            if (!isLoginPage) {
                router.replace('/admin/login')
            }
        }
    }, [_hasHydrated, isAdminAuthenticated, router])

    return (
        <div className="min-h-screen bg-[#09090b]">
            {/* Top bar — only shown if authenticated */}
            {isAdminAuthenticated && (
                <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#09090b]/80 backdrop-blur-xl">
                    <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
                        <div className="flex items-center gap-8">
                            <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-purple-700 shadow-lg shadow-violet-500/20">
                                    <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                                    </svg>
                                </div>
                                <span className="text-sm font-semibold text-white/90">ZenTeam Admin</span>
                            </div>
                            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
                                <Link 
                                    href="/admin/dashboard" 
                                    className={`transition ${pathname === '/admin/dashboard' ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}
                                >
                                    Dashboard
                                </Link>
                                <Link 
                                    href="/admin/users" 
                                    className={`transition ${pathname.startsWith('/admin/users') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}
                                >
                                    Kullanıcılar
                                </Link>
                                <Link 
                                    href="/admin/teams" 
                                    className={`transition ${pathname.startsWith('/admin/teams') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}
                                >
                                    Takımlar
                                </Link>
                                <Link 
                                    href="/admin/logs" 
                                    className={`transition ${pathname.startsWith('/admin/logs') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}
                                >
                                    Sistem Kayıtları
                                </Link>
                                <Link 
                                    href="/admin/audit-logs" 
                                    className={`transition ${pathname.startsWith('/admin/audit-logs') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}
                                >
                                    Denetim Kayıtları
                                </Link>
                                <Link 
                                    href="/admin/settings" 
                                    className={`transition ${pathname.startsWith('/admin/settings') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}
                                >
                                    Ayarlar
                                </Link>
                            </nav>
                        </div>
                        <button
                            onClick={() => {
                                adminLogout()
                                router.replace('/admin/login')
                            }}
                            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-white/50 transition hover:bg-white/[0.05] hover:text-white/80"
                        >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                            </svg>
                            Çıkış
                        </button>
                    </div>
                </header>
            )}
            {children}
        </div>
    )
}
