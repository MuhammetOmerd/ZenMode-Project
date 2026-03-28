'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
    LayoutDashboard, CheckSquare, FileText, Users, AlertTriangle,
    Trophy, Settings, LogOut, Activity, Network, Inbox, Download,
    Folder, Sparkles, Clock, GitBranch, Smile, ChevronLeft, X,
    BarChart2,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { notificationsApi } from '@/lib/api'

const globalNavItems = [
    { href: '/workspaces', icon: Folder, label: 'Çalışma Alanları' },
    { href: '/inbox', icon: Inbox, label: 'Gelen Kutusu' },
]

const workspaceNavItems = [
    { path: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: 'tasks', icon: CheckSquare, label: 'Görevler' },
    { path: 'daily-log', icon: FileText, label: 'Daily Log' },
    { path: 'team', icon: Users, label: 'Takım' },
    { path: 'risks', icon: AlertTriangle, label: 'Risk Analizi' },
    { path: 'health-matrix', icon: Activity, label: 'Sağlık Matrisi' },
    { path: 'workflow', icon: Network, label: 'İş Akışı & Bağımlılık' },
    { path: 'rewards', icon: Trophy, label: 'Ödüller' },
    { path: 'skill-tree', icon: Sparkles, label: 'Yetenek Ağacı' },
    { path: 'time-tracking', icon: Clock, label: 'Zaman Takibi' },
    { path: 'sprints', icon: GitBranch, label: 'Sprint Planlama' },
    { path: 'reports', icon: BarChart2, label: 'Raporlar' },
    { path: 'mood', icon: Smile, label: 'Mood Tracker' },
    { path: 'export', icon: Download, label: 'Dışa Aktarım' },
    { path: 'settings', icon: Settings, label: 'Ayarlar' },
]

interface SidebarProps {
    mobileOpen?: boolean
    onCloseMobile?: () => void
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
    const pathname = usePathname()
    const router = useRouter()
    const { user, logout } = useAuthStore()
    const { activeWorkspace } = useWorkspaceStore()
    const [unreadCount, setUnreadCount] = useState(0)
    const [collapsed, setCollapsed] = useState(() => {
        if (typeof window === 'undefined') return false
        return localStorage.getItem('zenteam-sidebar-collapsed') === 'true'
    })
    const [hovering, setHovering] = useState(false)
    // collapsed = kalıcı pin durumu; isOpen = anlık görsel durum
    const isOpen = !collapsed || hovering

    // Sayfa değişince mobil menüyü kapat
    useEffect(() => {
        onCloseMobile?.()
    }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

    // ESC tuşuyla kapat
    useEffect(() => {
        if (!mobileOpen) return
        const handler = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCloseMobile?.()
        }
        document.addEventListener('keydown', handler)
        return () => document.removeEventListener('keydown', handler)
    }, [mobileOpen, onCloseMobile])

    // Mobil açıkken body scroll'u kapat
    useEffect(() => {
        if (mobileOpen) {
            document.body.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = ''
        }
        return () => { document.body.style.overflow = '' }
    }, [mobileOpen])

    const toggleCollapsed = () => {
        setCollapsed(prev => {
            const next = !prev
            localStorage.setItem('zenteam-sidebar-collapsed', String(next))
            return next
        })
    }

    useEffect(() => {
        const teamId = activeWorkspace?.id || ''
        if (!teamId) return
        const fetchCount = async () => {
            try {
                const data = await notificationsApi.unreadCount(teamId)
                setUnreadCount(data?.count ?? 0)
            } catch { }
        }
        fetchCount()
        const interval = setInterval(fetchCount, 30000)
        return () => clearInterval(interval)
    }, [activeWorkspace?.id])

    const handleLogout = () => {
        logout()
        router.push('/')
    }

    const sidebarContent = (isMobile = false) => (
        <>
            {/* Logo + collapse/close toggle */}
            <div className={`border-b border-slate-200 dark:border-slate-800 flex items-center ${
                (!isOpen && !isMobile) ? 'justify-center py-4 px-2' : 'gap-3 px-3 py-5'
            }`}>
                {(isOpen || isMobile) && (
                    <>
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                            <span className="text-white font-bold text-sm">Z</span>
                        </div>
                        <span className="font-bold text-lg text-slate-800 dark:text-slate-100 tracking-tight flex-1 truncate">
                            ZenTeam
                        </span>
                    </>
                )}
                {isMobile ? (
                    <button
                        onClick={onCloseMobile}
                        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                        aria-label="Menüyü kapat"
                    >
                        <X size={18} />
                    </button>
                ) : (
                    <button
                        onClick={toggleCollapsed}
                        title={collapsed ? 'Sidebar\'ı aç' : 'Sidebar\'ı kapat'}
                        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                    >
                        <ChevronLeft
                            size={16}
                            className={`transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
                        />
                    </button>
                )}
            </div>

            {/* Nav */}
            <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto overflow-x-hidden custom-scrollbar">
                {globalNavItems.map((item) => {
                    const isActive = pathname === item.href
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            title={(!isOpen && !isMobile) ? item.label : undefined}
                            className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${isActive
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                        >
                            <item.icon
                                size={18}
                                className={`shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`}
                            />
                            {(isOpen || isMobile) && (
                                <>
                                    <span className="flex-1 truncate">{item.label}</span>
                                    {item.href === '/inbox' && unreadCount > 0 && (
                                        <span className="px-1.5 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-full leading-none shrink-0">
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </span>
                                    )}
                                </>
                            )}
                            {(!isOpen && !isMobile) && item.href === '/inbox' && unreadCount > 0 && (
                                <span className="absolute top-1 right-1 w-2 h-2 bg-blue-600 rounded-full" />
                            )}
                        </Link>
                    )
                })}

                {activeWorkspace && (
                    <>
                        <div className={`pt-4 pb-2 ${(!isOpen && !isMobile) ? 'px-0' : 'px-1'}`}>
                            <div className="h-px bg-slate-200 dark:bg-slate-700" />
                            {(isOpen || isMobile) && (
                                <div className="flex items-center gap-2 mt-3 mb-1">
                                    <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center shrink-0">
                                        <span className="text-white font-bold text-[10px]">
                                            {activeWorkspace.name.substring(0, 2).toUpperCase()}
                                        </span>
                                    </div>
                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider truncate flex-1">
                                        {activeWorkspace.name}
                                    </span>
                                </div>
                            )}
                            {(!isOpen && !isMobile) && (
                                <div className="flex justify-center mt-3 mb-1">
                                    <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center">
                                        <span className="text-white font-bold text-[10px]">
                                            {activeWorkspace.name.substring(0, 2).toUpperCase()}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                        {workspaceNavItems.map((item) => {
                            const href = `/w/${activeWorkspace.id}/${item.path}`
                            const isActive = pathname === href || pathname.startsWith(href + '/')
                            return (
                                <Link
                                    key={item.path}
                                    href={href}
                                    title={(!isOpen && !isMobile) ? item.label : undefined}
                                    className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${isActive
                                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                                    }`}
                                >
                                    <item.icon
                                        size={18}
                                        className={`shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`}
                                    />
                                    {(isOpen || isMobile) && <span className="truncate">{item.label}</span>}
                                </Link>
                            )
                        })}
                    </>
                )}
            </nav>

            {/* Footer */}
            <div className="px-2 py-4 border-t border-slate-200 dark:border-slate-800 space-y-0.5">
                {user && (isOpen || isMobile) && (
                    <div className="px-2.5 py-2 mb-1">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{user.full_name}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 truncate">{user.email}</p>
                    </div>
                )}
                <button
                    onClick={handleLogout}
                    title={(!isOpen && !isMobile) ? 'Çıkış Yap' : undefined}
                    className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm font-medium text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                    <LogOut size={18} className="shrink-0" />
                    {(isOpen || isMobile) && <span>Çıkış Yap</span>}
                </button>
            </div>
        </>
    )

    return (
        <>
            {/* ── Masaüstü sidebar ──────────────────────────────── */}
            <aside
                onMouseEnter={() => setHovering(true)}
                onMouseLeave={() => setHovering(false)}
                className={`
                    hidden md:flex flex-col
                    ${isOpen ? 'w-64' : 'w-16'}
                    bg-white dark:bg-[#0f1629]
                    border-r border-slate-200 dark:border-slate-800
                    shadow-sm shrink-0
                    transition-[width] duration-200 ease-in-out
                    overflow-hidden
                `}
            >
                {sidebarContent(false)}
            </aside>

            {/* ── Mobil overlay + çekmece ────────────────────────── */}
            {mobileOpen && (
                <div
                    className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}
            <aside
                className={`
                    md:hidden fixed inset-y-0 left-0 z-50 w-72
                    bg-white dark:bg-[#0f1629]
                    border-r border-slate-200 dark:border-slate-800
                    flex flex-col shadow-xl
                    transition-transform duration-300 ease-in-out
                    ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
                `}
                aria-label="Mobil navigasyon"
            >
                {sidebarContent(true)}
            </aside>
        </>
    )
}
