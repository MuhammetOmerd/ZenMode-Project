'use client'
import React, { useState, useEffect, useCallback } from 'react'
import {
    Bell, CheckCheck, Trash2, RefreshCw, Info, AlertTriangle,
    CheckCircle2, XCircle, Zap, Loader2, Inbox,
} from 'lucide-react'
import { notificationsApi, type Notification as ApiNotification } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'

type NotifType = 'info' | 'warning' | 'error' | 'success' | 'alert'

interface Notification {
    id: string | number
    message: string
    type: NotifType
    is_read: number
    created_at: string
    is_dynamic?: boolean
}

type Filter = 'all' | 'unread' | 'read'

const TYPE_CONFIG: Record<NotifType, { icon: React.ReactNode; bg: string; border: string; text: string }> = {
    info:    { icon: <Info size={16} />,          bg: 'bg-blue-50',    border: 'border-blue-200',   text: 'text-blue-600'   },
    warning: { icon: <AlertTriangle size={16} />, bg: 'bg-amber-50',   border: 'border-amber-200',  text: 'text-amber-600'  },
    error:   { icon: <XCircle size={16} />,       bg: 'bg-red-50',     border: 'border-red-200',    text: 'text-red-600'    },
    success: { icon: <CheckCircle2 size={16} />,  bg: 'bg-emerald-50', border: 'border-emerald-200',text: 'text-emerald-600'},
    alert:   { icon: <Zap size={16} />,           bg: 'bg-violet-50',  border: 'border-violet-200', text: 'text-violet-600' },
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
    if (mins < 60) return `${mins} dk önce`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24)  return `${hrs} sa önce`
    const days = Math.floor(hrs / 24)
    if (days < 7)  return `${days} gün önce`
    return new Date(dateStr).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

export default function InboxPage() {
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id || ''

    const [notifications, setNotifications] = useState<Notification[]>([])
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState<Filter>('all')
    const [actionLoading, setActionLoading] = useState<string | null>(null)

    const load = useCallback(async () => {
        if (!teamId) return
        setLoading(true)
        try {
            const data = await notificationsApi.list(teamId)
            const normalized: Notification[] = (data || []).map((item: ApiNotification) => ({
                ...item,
                type: normalizeNotifType(item.type),
            }))
            setNotifications(normalized)
        } finally {
            setLoading(false)
        }
    }, [teamId])

    useEffect(() => { load() }, [load])

    const markRead = async (id: string | number) => {
        setActionLoading(String(id))
        try {
            await notificationsApi.markAsRead(String(id), teamId)
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n))
        } finally {
            setActionLoading(null)
        }
    }

    const deleteOne = async (id: string | number) => {
        setActionLoading(`del-${id}`)
        try {
            await notificationsApi.delete(String(id), teamId)
            setNotifications(prev => prev.filter(n => n.id !== id))
        } finally {
            setActionLoading(null)
        }
    }

    const markAllRead = async () => {
        setActionLoading('mark-all')
        try {
            await notificationsApi.markAllRead(teamId)
            setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })))
        } finally {
            setActionLoading(null)
        }
    }

    const deleteRead = async () => {
        setActionLoading('del-read')
        try {
            await notificationsApi.deleteRead(teamId)
            setNotifications(prev => prev.filter(n => n.is_read !== 1))
        } finally {
            setActionLoading(null)
        }
    }

    const filtered = notifications.filter(n => {
        if (filter === 'unread') return n.is_read === 0
        if (filter === 'read')   return n.is_read === 1
        return true
    })

    const unreadCount = notifications.filter(n => n.is_read === 0).length

    return (
        <div className="h-full flex flex-col pb-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Header */}
            <div className="flex items-center justify-between mb-6 px-1">
                <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Gelen Kutusu</h1>
                    {unreadCount > 0 && (
                        <span className="px-2 py-0.5 bg-blue-600 text-white text-xs font-bold rounded-full">
                            {unreadCount}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={load}
                        disabled={loading}
                        className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 transition-colors disabled:opacity-50"
                        title="Yenile"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={markAllRead}
                        disabled={unreadCount === 0 || actionLoading === 'mark-all'}
                        className="flex items-center gap-2 px-3 py-2 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-40"
                    >
                        {actionLoading === 'mark-all'
                            ? <Loader2 size={14} className="animate-spin" />
                            : <CheckCheck size={14} />}
                        Tümünü Okundu İşaretle
                    </button>
                    <button
                        onClick={deleteRead}
                        disabled={notifications.filter(n => n.is_read === 1).length === 0 || actionLoading === 'del-read'}
                        className="flex items-center gap-2 px-3 py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 transition-colors disabled:opacity-40"
                    >
                        {actionLoading === 'del-read'
                            ? <Loader2 size={14} className="animate-spin" />
                            : <Trash2 size={14} />}
                        Okunanları Sil
                    </button>
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 mb-5 px-1 border-b border-slate-200">
                {([
                    { key: 'all',    label: 'Tümü',        count: notifications.length },
                    { key: 'unread', label: 'Okunmamış',   count: unreadCount },
                    { key: 'read',   label: 'Okunmuş',     count: notifications.filter(n => n.is_read === 1).length },
                ] as const).map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setFilter(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                            filter === tab.key
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        {tab.label}
                        <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${
                            filter === tab.key ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-500'
                        }`}>
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-1 space-y-2">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 size={28} className="animate-spin text-blue-400" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
                        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                            <Inbox size={28} className="text-slate-300" />
                        </div>
                        <p className="text-sm font-medium">
                            {filter === 'unread' ? 'Okunmamış bildirim yok' :
                             filter === 'read'   ? 'Okunmuş bildirim yok' :
                             'Henüz bildirim yok'}
                        </p>
                    </div>
                ) : (
                    filtered.map(notif => {
                        const cfg = TYPE_CONFIG[notif.type as NotifType] ?? TYPE_CONFIG.info
                        const isUnread = notif.is_read === 0
                        const isDynamic = notif.is_dynamic

                        return (
                            <div
                                key={notif.id}
                                className={`group flex items-start gap-4 p-4 rounded-2xl border transition-all ${
                                    isUnread
                                        ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md'
                                        : 'bg-slate-50/60 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-600'
                                }`}
                            >
                                {/* Type icon */}
                                <div className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center border ${cfg.bg} ${cfg.border} ${cfg.text}`}>
                                    {cfg.icon}
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <p className={`text-sm leading-relaxed ${isUnread ? 'text-slate-800 dark:text-slate-100 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                                        {notif.message}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1.5">
                                        <span className="text-xs text-slate-400">{timeAgo(notif.created_at)}</span>
                                        {isDynamic && (
                                            <span className="text-[10px] font-bold text-violet-500 bg-violet-50 px-1.5 py-0.5 rounded-full uppercase tracking-wider">Otomatik</span>
                                        )}
                                        {isUnread && (
                                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                                        )}
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                    {isUnread && !isDynamic && (
                                        <button
                                            onClick={() => markRead(notif.id)}
                                            disabled={actionLoading === String(notif.id)}
                                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                            title="Okundu işaretle"
                                        >
                                            {actionLoading === String(notif.id)
                                                ? <Loader2 size={14} className="animate-spin" />
                                                : <CheckCheck size={14} />}
                                        </button>
                                    )}
                                    {!isDynamic && (
                                        <button
                                            onClick={() => deleteOne(notif.id)}
                                            disabled={actionLoading === `del-${notif.id}`}
                                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                            title="Sil"
                                        >
                                            {actionLoading === `del-${notif.id}`
                                                ? <Loader2 size={14} className="animate-spin" />
                                                : <Trash2 size={14} />}
                                        </button>
                                    )}
                                </div>
                            </div>
                        )
                    })
                )}
            </div>
        </div>
    )
}
