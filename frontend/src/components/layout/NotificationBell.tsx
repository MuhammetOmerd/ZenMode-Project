'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, CheckCheck, Info, AlertTriangle, CheckCircle2, XCircle, Zap, Loader2 } from 'lucide-react'
import { notificationsApi, type Notification as ApiNotification } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useRealtimeStore } from '@/stores/realtime-store'

type NotifType = 'info' | 'warning' | 'error' | 'success' | 'alert'

interface Notification {
    id: string | number
    message: string
    type: NotifType
    is_read: number
    created_at: string
    is_dynamic?: boolean
}

const TYPE_CONFIG: Record<NotifType, { icon: React.ReactNode; text: string; dot: string; bg: string }> = {
    info:    { icon: <Info size={12} />,          text: 'text-blue-500',    dot: 'bg-blue-400',    bg: 'bg-blue-50'    },
    warning: { icon: <AlertTriangle size={12} />, text: 'text-amber-500',   dot: 'bg-amber-400',   bg: 'bg-amber-50'   },
    error:   { icon: <XCircle size={12} />,       text: 'text-red-500',     dot: 'bg-red-400',     bg: 'bg-red-50'     },
    success: { icon: <CheckCircle2 size={12} />,  text: 'text-emerald-500', dot: 'bg-emerald-400', bg: 'bg-emerald-50' },
    alert:   { icon: <Zap size={12} />,           text: 'text-violet-500',  dot: 'bg-violet-400',  bg: 'bg-violet-50'  },
}

function normalizeNotifType(value: string): NotifType {
    if (value === 'info' || value === 'warning' || value === 'error' || value === 'success' || value === 'alert') {
        return value
    }
    return 'info'
}

function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1)  return 'Az önce'
    if (mins < 60) return `${mins} dk`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24)  return `${hrs} sa`
    return `${Math.floor(hrs / 24)} gün`
}

export default function NotificationBell() {
    const router = useRouter()
    const { activeWorkspace } = useWorkspaceStore()
    const { getSocket } = useRealtimeStore()
    const teamId = activeWorkspace?.id || ''
    const [open, setOpen] = useState(false)
    const [visible, setVisible] = useState(false)   // controls CSS transition
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [loading, setLoading] = useState(false)
    const [markingAll, setMarkingAll] = useState(false)
    const [shake, setShake] = useState(false)
    const ref = useRef<HTMLDivElement>(null)
    const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

    // İlk yükleme: unread sayısını çek
    useEffect(() => {
        if (!teamId) return
        const fetchCount = async () => {
            try {
                const data = await notificationsApi.unreadCount(teamId)
                setUnreadCount(data?.count ?? 0)
            } catch {}
        }
        fetchCount()
        // 60 saniyede bir yedek polling (WebSocket'e ek güvence)
        const iv = setInterval(fetchCount, 60000)
        return () => clearInterval(iv)
    }, [teamId])

    // WebSocket: yeni bildirim gelince anında güncelle
    useEffect(() => {
        const socket = getSocket()
        if (!socket) return

        const handleNew = (payload: any) => {
            const raw: ApiNotification = payload?.notification ?? payload
            const notif: Notification = {
                ...raw,
                type: normalizeNotifType(raw?.type ?? 'info'),
            }
            if (!notif?.message) return

            // Unread sayacı artır
            setUnreadCount(prev => prev + 1)

            // Dropdown açıksa listeye ekle
            setNotifications(prev => {
                const newList = [{ ...notif, is_read: 0, is_dynamic: true }, ...prev]
                return newList.slice(0, 6)
            })

            // Bell'i salla
            setShake(true)
            setTimeout(() => setShake(false), 600)
        }

        const unsub1 = socket.on('notification.created', handleNew)
        const unsub2 = socket.on('notification.new', handleNew)

        return () => {
            unsub1()
            unsub2()
        }
    }, [getSocket])

    const loadNotifications = useCallback(async () => {
        if (!teamId) return
        setLoading(true)
        try {
            const data = await notificationsApi.list(teamId)
            const normalized: Notification[] = (data || []).map((item: ApiNotification) => ({
                ...item,
                type: normalizeNotifType(item.type),
            }))
            setNotifications(normalized.slice(0, 6))
            const count = normalized.filter((n: Notification) => n.is_read === 0).length
            setUnreadCount(count)
        } finally {
            setLoading(false)
        }
    }, [teamId])

    const handleEnter = () => {
        if (leaveTimer.current) clearTimeout(leaveTimer.current)
        if (!open) {
            setOpen(true)
            loadNotifications()
            // tiny delay so DOM mounts before transition fires
            requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)))
        }
    }

    const handleLeave = () => {
        leaveTimer.current = setTimeout(() => {
            setVisible(false)
            setTimeout(() => setOpen(false), 220)
        }, 120)
    }

    const markAllRead = async (e: React.MouseEvent) => {
        e.stopPropagation()
        setMarkingAll(true)
        try {
            await notificationsApi.markAllRead(teamId)
            setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })))
            setUnreadCount(0)
        } finally {
            setMarkingAll(false)
        }
    }

    const goToInbox = () => {
        setOpen(false)
        setVisible(false)
        router.push('/inbox')
    }

    return (
        <div
            ref={ref}
            className="relative"
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
        >
            {/* Bell button */}
            <button
                onClick={goToInbox}
                className={`relative p-2 rounded-xl transition-all duration-200 ${
                    open
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 scale-95'
                        : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300'
                } ${shake ? 'animate-[bell-shake_0.5s_ease-in-out]' : ''}`}
                aria-label={`Bildirimler${unreadCount > 0 ? ` (${unreadCount} okunmamış)` : ''}`}
            >
                <Bell size={18} strokeWidth={1.8} className={unreadCount > 0 ? 'text-slate-600 dark:text-slate-300' : ''} />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none shadow-sm animate-in zoom-in duration-300">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Floating dropdown */}
            {open && (
                <div
                    style={{
                        opacity: visible ? 1 : 0,
                        transform: visible ? 'translateY(0) scale(1)' : 'translateY(-8px) scale(0.96)',
                        transition: 'opacity 0.28s cubic-bezier(0.16,1,0.3,1), transform 0.28s cubic-bezier(0.16,1,0.3,1)',
                        background: 'rgba(255,255,255,0.82)',
                        backdropFilter: 'blur(24px) saturate(1.8)',
                        WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
                        border: '1px solid rgba(255,255,255,0.55)',
                        boxShadow: '0 2px 24px rgba(0,0,0,0.07), 0 1px 4px rgba(0,0,0,0.04)',
                    }}
                    className="absolute right-0 top-full mt-3 w-[320px] rounded-2xl z-50 overflow-hidden"
                >
                    {/* Arrow */}
                    <div style={{ background: 'rgba(255,255,255,0.82)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.55)' }} className="absolute -top-[5px] right-[14px] w-[10px] h-[10px] rotate-45 z-10 border-r-0 border-b-0" />

                    {/* Header */}
                    <div className="flex items-center justify-between px-4 pt-4 pb-3">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-800 tracking-tight">Bildirimler</span>
                            {unreadCount > 0 && (
                                <span className="px-1.5 py-[1px] bg-violet-600 text-white text-[9px] font-bold rounded-full leading-none">
                                    {unreadCount}
                                </span>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <button
                                onClick={markAllRead}
                                disabled={markingAll}
                                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-blue-600 font-medium transition-colors"
                            >
                                {markingAll ? <Loader2 size={10} className="animate-spin" /> : <CheckCheck size={10} />}
                                Tümünü okundu işaretle
                            </button>
                        )}
                    </div>

                    {/* Divider */}
                    <div className="h-px mx-3" style={{ background: 'rgba(0,0,0,0.06)' }} />

                    {/* List */}
                    <div className="max-h-[280px] overflow-y-auto py-1">
                        {loading ? (
                            <div className="flex items-center justify-center py-10">
                                <Loader2 size={18} className="animate-spin text-blue-300" />
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2 text-slate-300">
                                <Bell size={20} strokeWidth={1.5} />
                                <p className="text-[11px]">Bildirim yok</p>
                            </div>
                        ) : (
                            notifications.map((n) => {
                                const cfg = TYPE_CONFIG[n.type as NotifType] ?? TYPE_CONFIG.info
                                const isUnread = n.is_read === 0
                                return (
                                    <div
                                        key={n.id}
                                        className={`flex items-start gap-3 px-4 py-2.5 mx-1 my-0.5 rounded-xl transition-colors cursor-default ${
                                            isUnread ? '' : ''
                                        }`}
                                        style={{ background: isUnread ? 'rgba(255,255,255,0.6)' : 'transparent' }}
                                    >
                                        {/* Type icon pill */}
                                        <div className={`shrink-0 mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center ${cfg.bg} ${cfg.text}`}>
                                            {cfg.icon}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-[11.5px] leading-relaxed line-clamp-2 ${isUnread ? 'text-slate-700 font-medium' : 'text-slate-400'}`}>
                                                {n.message}
                                            </p>
                                            <p className="text-[10px] text-slate-300 mt-0.5">{timeAgo(n.created_at)}</p>
                                        </div>
                                        {isUnread && (
                                            <div className={`shrink-0 w-1.5 h-1.5 rounded-full mt-1.5 ${cfg.dot}`} />
                                        )}
                                    </div>
                                )
                            })
                        )}
                    </div>

                    {/* Footer */}
                    <div className="p-2 pt-1">
                        <button
                            onClick={goToInbox}
                            className="w-full py-2 text-[11.5px] font-semibold text-slate-500 hover:text-blue-600 rounded-xl transition-all duration-150"
                                style={{ background: 'transparent' }}
                                onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.04)')}
                                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                            Tümünü Gör →
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
