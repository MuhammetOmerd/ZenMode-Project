'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
    LayoutDashboard, CheckSquare, FileText, Users, AlertTriangle,
    Trophy, Settings, LogOut, Activity, Network, Inbox, Download,
    Folder, Sparkles, Clock, GitBranch, Smile, X,
    BarChart2,
} from 'lucide-react'
import { AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { notificationsApi } from '@/lib/api'
import { WorkspaceFlyout } from '@/components/layout/WorkspaceFlyout'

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

    // Workspace flyout
    const [flyoutOpen, setFlyoutOpen] = useState(false)
    const [flyoutAnchorY, setFlyoutAnchorY] = useState(0)
    const flyoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const workspaceLinkRef = useRef<HTMLAnchorElement>(null)

    const openFlyout = () => {
        if (flyoutTimer.current) clearTimeout(flyoutTimer.current)
        if (workspaceLinkRef.current) {
            setFlyoutAnchorY(workspaceLinkRef.current.getBoundingClientRect().top)
        }
        setFlyoutOpen(true)
    }

    const closeFlyoutDelayed = () => {
        flyoutTimer.current = setTimeout(() => setFlyoutOpen(false), 200)
    }

    // pinned = sidebar kilitli mi (hover çalışmaz)
    const [pinned, setPinned] = useState(() => {
        if (typeof window === 'undefined') return true
        return localStorage.getItem('zenteam-sidebar-pinned') !== 'false'
    })
    // pinnedOpen = kilit durumunda sidebar açık mı kapalı mı
    const [pinnedOpen, setPinnedOpen] = useState(() => {
        if (typeof window === 'undefined') return true
        return localStorage.getItem('zenteam-sidebar-open') !== 'false'
    })
    // hovering = mouse nav/footer üzerinde mi
    const [hovering, setHovering] = useState(false)

    // Sidebar görsel durumu:
    // pinned → pinnedOpen'a bak
    // unpinned → hovering'e bak
    const isOpen = pinned ? pinnedOpen : hovering

    // Z'ye tıklama → pinned toggle
    // Sabitliyorsa: şu anki görsel durumu (isOpen) kilitle
    const togglePin = () => {
        setPinned(prev => {
            const next = !prev
            if (next) {
                // Sabitleniyor: şu anki görsel durumu kaydet
                setPinnedOpen(isOpen)
                localStorage.setItem('zenteam-sidebar-open', String(isOpen))
            }
            localStorage.setItem('zenteam-sidebar-pinned', String(next))
            return next
        })
    }

    // Mode döngüsü: hover → açık kilit → kapalı kilit → hover
    const cycleMode = () => {
        if (!pinned) {
            // hover → açık kilit
            setPinned(true)
            setPinnedOpen(true)
            localStorage.setItem('zenteam-sidebar-pinned', 'true')
            localStorage.setItem('zenteam-sidebar-open', 'true')
        } else if (pinnedOpen) {
            // açık kilit → kapalı kilit
            setPinnedOpen(false)
            localStorage.setItem('zenteam-sidebar-open', 'false')
        } else {
            // kapalı kilit → hover
            setPinned(false)
            localStorage.setItem('zenteam-sidebar-pinned', 'false')
        }
    }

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

    // Hover handlers — sadece pinned=false iken çalışır
    const onHoverEnter = () => { if (!pinned) setHovering(true) }
    const onHoverLeave = () => { if (!pinned) setHovering(false) }

    const sidebarContent = (isMobile = false) => (
        <>
            {/* ── Header ────────────────────────────────────── */}
            <div className={`border-b border-slate-200 dark:border-white/[0.05] ${
                (isOpen || isMobile) ? 'flex items-center gap-3 px-3 py-4' : 'flex flex-col items-center gap-1.5 py-3'
            }`}>
                {/* Z logosu = sabitleme butonu (masaüstü) */}
                {!isMobile ? (
                    <button
                        onClick={togglePin}
                        title={pinned ? 'Serbest moda geç (hover)' : 'Sabitle'}
                        aria-label={pinned ? 'Serbest moda geç (hover)' : 'Kenar çubuğunu sabitle'}
                        className="w-9 h-9 rounded-xl bg-violet-600 hover:bg-violet-700 active:scale-90 flex items-center justify-center shrink-0 transition-all duration-300 cursor-pointer shadow-sm hover:shadow-md dark:shadow-violet-900/30 dark:hover:shadow-violet-900/50"
                    >
                        <span
                            className={`text-white font-bold text-[15px] select-none transition-transform duration-300 ease-in-out ${
                                !pinned ? '-rotate-45' : 'rotate-0'
                            }`}
                        >
                            Z
                        </span>
                    </button>
                ) : (
                    <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center shrink-0 shadow-sm">
                        <span className="text-white font-bold text-[15px] select-none">Z</span>
                    </div>
                )}

                {/* Mode göstergesi — Z'nin altında (collapsed) veya sağda (expanded) */}
                {!isMobile && (
                    <button
                        onClick={cycleMode}
                        title={
                            !pinned
                                ? 'Hover modu — tıkla: açık sabitle'
                                : pinnedOpen
                                ? 'Açık sabitli — tıkla: kapalı sabitle'
                                : 'Kapalı sabitli — tıkla: hover modu'
                        }
                        className={`flex items-center justify-center rounded-md transition-all duration-200 hover:scale-110 ${
                            isOpen ? 'w-6 h-4 order-last ml-auto' : 'w-8 h-4'
                        }`}
                    >
                        {!pinned ? (
                            /* Hover modu: küçük animasyonlu çizgi */
                            <span className="flex items-center gap-[2px] transition-all duration-200">
                                <span className="w-1 h-1 rounded-full bg-violet-400 animate-pulse transition-all duration-200" />
                                <span className="w-1 h-1 rounded-full bg-violet-400 animate-pulse [animation-delay:150ms] transition-all duration-200" />
                                <span className="w-1 h-1 rounded-full bg-violet-400 animate-pulse [animation-delay:300ms] transition-all duration-200" />
                            </span>
                        ) : pinnedOpen ? (
                            /* Açık kilit: küçük violet çubuk */
                            <span className="w-5 h-[3px] rounded-full bg-violet-500 transition-all duration-200" />
                        ) : (
                            /* Kapalı kilit: küçük gri nokta */
                            <span className="w-[6px] h-[6px] rounded-full bg-slate-400 dark:bg-slate-500 transition-all duration-200" />
                        )}
                    </button>
                )}

                <span className={`font-bold text-lg text-slate-800 dark:text-slate-100 tracking-tight flex-1 whitespace-nowrap transition-opacity duration-200 ${(isOpen || isMobile) ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden'}`}>
                    ZenTeam
                </span>

                {isMobile && (
                    <button
                        onClick={onCloseMobile}
                        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-700 dark:hover:text-slate-300 transition-colors ml-auto"
                        aria-label="Menüyü kapat"
                    >
                        <X size={18} />
                    </button>
                )}
            </div>

            {/* ── Nav ───────────────────────────────────────── */}
            <nav
                aria-label="Uygulama menüsü"
                className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto overflow-x-hidden custom-scrollbar"
                onMouseEnter={() => !isMobile && onHoverEnter()}
                onMouseLeave={() => !isMobile && onHoverLeave()}
            >
                {globalNavItems.map((item) => {
                    const isActive = pathname === item.href
                    const isWorkspaceLink = item.href === '/workspaces'
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            ref={(!isMobile && isWorkspaceLink) ? workspaceLinkRef : undefined}
                            onMouseEnter={(!isMobile && isWorkspaceLink) ? openFlyout : undefined}
                            onMouseLeave={(!isMobile && isWorkspaceLink) ? closeFlyoutDelayed : undefined}
                            title={(!isOpen && !isMobile) ? item.label : undefined}
                            aria-label={item.label}
                            aria-current={isActive ? 'page' : undefined}
                            className={`relative flex items-center rounded-xl text-sm font-medium transition-all ${
                                (!isOpen && !isMobile) ? 'justify-center gap-0 px-0 py-3' : 'gap-3 px-2.5 py-2.5'
                            } ${isActive
                                ? 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-400'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                        >
                            <item.icon
                                size={18}
                                className={`shrink-0 ${isActive ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'}`}
                            />
                            <span className={`whitespace-nowrap truncate transition-all duration-200 ${(isOpen || isMobile) ? 'opacity-100 flex-1' : 'opacity-0 w-0 overflow-hidden flex-none'}`}>{item.label}</span>
                            {item.href === '/inbox' && unreadCount > 0 && (
                                (isOpen || isMobile) ? (
                                    <span className="px-1.5 py-0.5 bg-violet-600 text-white text-[10px] font-bold rounded-full leading-none shrink-0 transition-all duration-200">
                                        {unreadCount > 99 ? '99+' : unreadCount}
                                    </span>
                                ) : (
                                    <span className="absolute top-1 right-1 w-2 h-2 bg-violet-600 rounded-full transition-all duration-200" />
                                )
                            )}
                        </Link>
                    )
                })}

                {activeWorkspace && (
                    <>
                        <div className={`pt-4 pb-2 transition-all duration-200 ${(!isOpen && !isMobile) ? 'px-0' : 'px-1'}`}>
                            <div className="h-px bg-slate-200 dark:bg-white/[0.06]" />
                            <div className={`flex items-center mt-3 mb-1 transition-all duration-200 ${(!isOpen && !isMobile) ? 'justify-center gap-0' : 'gap-2'}`}>
                                <div className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center shrink-0 shadow-sm ring-1 ring-violet-500/50">
                                    <span className="text-white font-bold text-[11px]">
                                        {activeWorkspace.name.substring(0, 2).toUpperCase()}
                                    </span>
                                </div>
                                <span className={`text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider whitespace-nowrap truncate transition-all duration-200 ${(isOpen || isMobile) ? 'opacity-100 flex-1' : 'opacity-0 w-0 overflow-hidden flex-none'}`}>
                                    {activeWorkspace.name}
                                </span>
                            </div>
                        </div>
                        {workspaceNavItems.map((item) => {
                            const href = `/w/${activeWorkspace.id}/${item.path}`
                            const isActive = pathname === href || pathname.startsWith(href + '/')
                            return (
                                <Link
                                    key={item.path}
                                    href={href}
                                    title={(!isOpen && !isMobile) ? item.label : undefined}
                                    aria-label={item.label}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`relative flex items-center rounded-xl text-sm font-medium transition-all ${
                                        (!isOpen && !isMobile) ? 'justify-center gap-0 px-0 py-3' : 'gap-3 px-2.5 py-2.5'
                                    } ${isActive
                                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                                    }`}
                                >
                                    <item.icon
                                        size={18}
                                        className={`shrink-0 ${isActive ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'}`}
                                    />
                                    <span className={`whitespace-nowrap truncate transition-all duration-200 ${(isOpen || isMobile) ? 'opacity-100 flex-1' : 'opacity-0 w-0 overflow-hidden flex-none'}`}>{item.label}</span>
                                </Link>
                            )
                        })}
                    </>
                )}
            </nav>

            {/* ── Footer ────────────────────────────────────── */}
            <div
                className="px-2 py-4 border-t border-slate-200 dark:border-white/[0.05] space-y-0.5"
                onMouseEnter={() => !isMobile && onHoverEnter()}
                onMouseLeave={() => !isMobile && onHoverLeave()}
            >
                {user && (
                    <div className={`px-2.5 py-2 mb-1 transition-opacity duration-200 ${(isOpen || isMobile) ? 'opacity-100' : 'opacity-0 h-0 overflow-hidden'}`}>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap truncate">{user.full_name}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap truncate">{user.email}</p>
                    </div>
                )}
                <button
                    onClick={handleLogout}
                    title={(!isOpen && !isMobile) ? 'Çıkış Yap' : undefined}
                    className={`w-full flex items-center rounded-xl text-sm font-medium text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all ${
                        (!isOpen && !isMobile) ? 'justify-center gap-0 px-0 py-3' : 'gap-3 px-2.5 py-2.5'
                    }`}
                >
                    <LogOut size={18} className="shrink-0" />
                    <span className={`whitespace-nowrap transition-all duration-200 ${(isOpen || isMobile) ? 'opacity-100 flex-1 text-left' : 'opacity-0 w-0 overflow-hidden flex-none'}`}>Çıkış Yap</span>
                </button>
            </div>
        </>
    )

    return (
        <>
            {/* ── Workspace flyout portal (masaüstü) ─────────────── */}
            <AnimatePresence>
                {flyoutOpen && (
                    <WorkspaceFlyout
                        anchorY={flyoutAnchorY}
                        sidebarWidth={isOpen ? 256 : 64}
                        onMouseEnter={openFlyout}
                        onMouseLeave={closeFlyoutDelayed}
                    />
                )}
            </AnimatePresence>

            {/* ── Masaüstü sidebar ──────────────────────────────── */}
            <aside
                aria-label="Ana navigasyon"
                className={`
                    hidden md:flex flex-col
                    ${isOpen ? 'w-64' : 'w-16'}
                    bg-white dark:bg-[#0c0c0f]
                    border-r border-slate-200 dark:border-white/[0.05]
                    shadow-sm shrink-0
                    transition-[width] duration-200 ease-in-out
                    overflow-hidden
                `}
            >
                {sidebarContent(false)}
            </aside>

            {/* ── Mobil overlay + çekmece ────────────────────────── */}
            <div
                className={`md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                onClick={onCloseMobile}
                aria-hidden="true"
            />
            <aside
                className={`
                    md:hidden fixed inset-y-0 left-0 z-50 w-72
                    bg-white dark:bg-[#0c0c0f]
                    border-r border-slate-200 dark:border-white/[0.05]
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
