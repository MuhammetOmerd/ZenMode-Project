'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, CheckCheck, Info, AlertTriangle, CheckCircle2, XCircle, Zap, Loader2 } from 'lucide-react'
import { notificationsApi } from '@/lib/api'

type NotifType = 'info' | 'warning' | 'error' | 'success' | 'alert'

interface Notification {
    id: string | number
    message: string
    type: NotifType
    is_read: number
    created_at: string
    is_dynamic?: boolean
}

const TYPE_CONFIG: Record<NotifType, { icon: React.ReactNode; text: string; dot: string }> = {
    info:    { icon: <Info size={13} />,          text: 'text-blue-500',    dot: 'bg-blue-500'    },
    warning: { icon: <AlertTriangle size={13} />, text: 'text-amber-500',   dot: 'bg-amber-500'   },
    error:   { icon: <XCircle size={13} />,       text: 'text-red-500',     dot: 'bg-red-500'     },
    success: { icon: <CheckCircle2 size={13} />,  text: 'text-emerald-500', dot: 'bg-emerald-500' },
    alert:   { icon: <Zap size={13} />,           text: 'text-violet-500',  dot: 'bg-violet-500'  },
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
    const [open, setOpen] = useState(false)
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [loading, setLoading] = useState(false)
    const [markingAll, setMarkingAll] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    // Close on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', handler)
        return () => document.removeEventListener('mousedown', handler)
    }, [])

    // Poll unread count
    useEffect(() => {
        const fetch = async () => {
            try {
                const data = await notificationsApi.unreadCount()
                setUnreadCount(data?.count ?? 0)
            } catch {}
        }
        fetch()
        const iv = setInterval(fetch, 30000)
        return () => clearInterval(iv)
    }, [])

    const loadNotifications = useCallback(async () => {
        setLoading(true)
        try {
            const data = await notificationsApi.list(true)
            setNotifications((data || []).slice(0, 6))
            const count = (data || []).filter((n: Notification) => n.is_read === 0).length
            setUnreadCount(count)
        } finally {
            setLoading(false)
        }
    }, [])

    const handleOpen = () => {
        setOpen(v => {
            if (!v) loadNotifications()
            return !v
        })
    }

    const markAllRead = async (e: React.MouseEvent) => {
        e.stopPropagation()
        setMarkingAll(true)
        try {
            await notificationsApi.markAllRead()
            setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })))
            setUnreadCount(0)
        } finally {
            setMarkingAll(false)
        }
    }

    const goToInbox = () => {
        setOpen(false)
        router.push('/inbox')
    }

    return (
        <div ref={ref} className="relative">
            {/* Bell button */}
            <button
                onClick={handleOpen}
                className={`relative p-2 rounded-xl transition-colors ${
                    open ? 'bg-blue-50 text-blue-600' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
            >
                <Bell size={19} />
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown */}
            {open && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Header */}
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-800">Bildirimler</span>
                            {unreadCount > 0 && (
                                <span className="px-1.5 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-full">
                                    {unreadCount}
                                </span>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <button
                                onClick={markAllRead}
                                disabled={markingAll}
                                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors"
                            >
                                {markingAll
                                    ? <Loader2 size={11} className="animate-spin" />
                                    : <CheckCheck size={11} />}
                                Tümünü okundu işaretle
                            </button>
                        )}
                    </div>

                    {/* List */}
                    <div className="max-h-72 overflow-y-auto">
                        {loading ? (
                            <div className="flex items-center justify-center py-10">
                                <Loader2 size={20} className="animate-spin text-blue-400" />
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2 text-slate-400">
                                <Bell size={22} className="text-slate-200" />
                                <p className="text-xs">Bildirim yok</p>
                            </div>
                        ) : (
                            notifications.map((n, i) => {
                                const cfg = TYPE_CONFIG[n.type as NotifType] ?? TYPE_CONFIG.info
                                const isUnread = n.is_read === 0
                                return (
                                    <div
                                        key={n.id}
                                        className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                                            isUnread ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                                        } ${i !== 0 ? 'border-t border-slate-100' : ''}`}
                                    >
                                        <div className={`shrink-0 mt-0.5 ${cfg.text}`}>{cfg.icon}</div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-xs leading-relaxed line-clamp-2 ${isUnread ? 'text-slate-800 font-medium' : 'text-slate-500'}`}>
                                                {n.message}
                                            </p>
                                            <p className="text-[10px] text-slate-400 mt-1">{timeAgo(n.created_at)}</p>
                                        </div>
                                        {isUnread && <div className={`shrink-0 w-1.5 h-1.5 rounded-full mt-1.5 ${cfg.dot}`} />}
                                    </div>
                                )
                            })
                        )}
                    </div>

                    {/* Footer */}
                    <div className="border-t border-slate-100 p-2">
                        <button
                            onClick={goToInbox}
                            className="w-full py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                        >
                            Tümünü Gör →
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
