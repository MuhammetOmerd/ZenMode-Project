'use client'

import { useEffect, useMemo, useState } from 'react'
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
    const [isCommandOpen, setIsCommandOpen] = useState(false)
    const [commandQuery, setCommandQuery] = useState('')

    useEffect(() => {
        if (_hasHydrated && !isAdminAuthenticated) {
            const isLoginPage = window.location.pathname === '/admin/login'
            if (!isLoginPage) {
                router.replace('/admin/login')
            }
        }
    }, [_hasHydrated, isAdminAuthenticated, router])

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault()
                setIsCommandOpen((prev) => !prev)
            }
            if (event.key === 'Escape') {
                setIsCommandOpen(false)
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [])

    const commands = useMemo(() => [
        { id: 'go-dashboard', label: 'Dashboarda Git', hint: '/admin/dashboard', run: () => router.push('/admin/dashboard') },
        { id: 'go-users', label: 'Kullanicilara Git', hint: '/admin/users', run: () => router.push('/admin/users') },
        { id: 'go-teams', label: 'Takimlara Git', hint: '/admin/teams', run: () => router.push('/admin/teams') },
        { id: 'go-settings', label: 'Ayarlara Git', hint: '/admin/settings', run: () => router.push('/admin/settings') },
        { id: 'go-risk', label: 'Risk Merkezini Ac', hint: 'Dashboard > Risk', run: () => router.push('/admin/dashboard#risk-center') },
        { id: 'go-ops', label: 'Operasyon Merkezini Ac', hint: 'Dashboard > Operasyon', run: () => router.push('/admin/dashboard#operations-center') },
        { id: 'logout', label: 'Cikis Yap', hint: 'Guvenli cikis', run: () => { adminLogout(); router.replace('/admin/login') } },
    ], [adminLogout, router])

    const filteredCommands = commands.filter((command) => {
        const q = commandQuery.trim().toLowerCase()
        if (!q) return true
        return command.label.toLowerCase().includes(q) || command.hint.toLowerCase().includes(q)
    })

    const executeCommand = (run: () => void) => {
        run()
        setIsCommandOpen(false)
        setCommandQuery('')
    }

    return (
        <div className="min-h-screen bg-[#09090b]">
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
                                <Link href="/admin/dashboard" className={`transition ${pathname === '/admin/dashboard' ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}>Dashboard</Link>
                                <Link href="/admin/users" className={`transition ${pathname.startsWith('/admin/users') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}>Kullanicilar</Link>
                                <Link href="/admin/teams" className={`transition ${pathname.startsWith('/admin/teams') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}>Takimlar</Link>
                                <Link href="/admin/logs" className={`transition ${pathname.startsWith('/admin/logs') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}>Sistem Kayitlari</Link>
                                <Link href="/admin/audit-logs" className={`transition ${pathname.startsWith('/admin/audit-logs') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}>Denetim Kayitlari</Link>
                                <Link href="/admin/settings" className={`transition ${pathname.startsWith('/admin/settings') ? 'text-violet-400' : 'text-white/50 hover:text-white/80'}`}>Ayarlar</Link>
                            </nav>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setIsCommandOpen(true)}
                                className="hidden md:flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-white/60 border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] transition-colors"
                            >
                                <span>Komut</span>
                                <span className="text-[10px] text-white/40">Ctrl/Cmd + K</span>
                            </button>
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
                                Cikis
                            </button>
                        </div>
                    </div>
                </header>
            )}
            {children}
            {isCommandOpen && (
                <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm p-4" onClick={() => setIsCommandOpen(false)}>
                    <div className="mx-auto mt-20 w-full max-w-2xl rounded-2xl border border-white/[0.08] bg-[#0b0b0f]" onClick={(event) => event.stopPropagation()}>
                        <div className="border-b border-white/[0.08] p-3">
                            <input
                                autoFocus
                                value={commandQuery}
                                onChange={(event) => setCommandQuery(event.target.value)}
                                placeholder="Bir komut yaz... (ornek: kullanicilar, ayarlar, risk)"
                                className="w-full rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-violet-500/60"
                            />
                        </div>
                        <div className="max-h-[60vh] overflow-y-auto p-2">
                            {filteredCommands.length === 0 ? (
                                <div className="px-3 py-4 text-sm text-white/40">Komut bulunamadi.</div>
                            ) : (
                                filteredCommands.map((command) => (
                                    <button
                                        key={command.id}
                                        onClick={() => executeCommand(command.run)}
                                        className="w-full rounded-lg px-3 py-2 text-left hover:bg-white/[0.04] transition-colors"
                                    >
                                        <p className="text-sm font-medium text-white/90">{command.label}</p>
                                        <p className="text-xs text-white/40 mt-0.5">{command.hint}</p>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
