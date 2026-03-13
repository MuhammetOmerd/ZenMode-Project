'use client'
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, Bell, CheckCheck, Clock, AlertTriangle,
    Info, Shield, MessageSquare, TrendingUp,
    Award, Settings, ChevronRight
} from 'lucide-react';
import { notificationsApi } from '../lib/api';

const categoryConfig = [
    { id: 'all', label: 'Tüm Bildirimler', icon: Bell },
    { id: 'info', label: 'Bilgilendirme', icon: Info },
    { id: 'warning', label: 'Uyarılar', icon: AlertTriangle },
    { id: 'success', label: 'Başarılar', icon: Award },
    { id: 'error', label: 'Hatalar', icon: Shield },
    { id: 'alert', label: 'Hatırlatmalar', icon: Clock },
];

function getNotificationIcon(type) {
    switch (type) {
        case 'warning': return <AlertTriangle size={16} className="text-amber-400" />;
        case 'error': return <Shield size={16} className="text-red-400" />;
        case 'success': return <Award size={16} className="text-emerald-400" />;
        case 'alert': return <Clock size={16} className="text-purple-400" />;
        default: return <Info size={16} className="text-blue-400" />;
    }
}

function getIconBgColor(type) {
    switch (type) {
        case 'warning': return 'bg-amber-400/10';
        case 'error': return 'bg-red-400/10';
        case 'success': return 'bg-emerald-400/10';
        case 'alert': return 'bg-purple-400/10';
        default: return 'bg-blue-400/10';
    }
}

function timeAgo(dateStr) {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Az önce';
    if (diffMins < 60) return `${diffMins} dk önce`;
    if (diffHours < 24) return `${diffHours} saat önce`;
    if (diffDays === 1) return 'Dün';
    return `${diffDays} gün önce`;
}

function groupByDate(notifications) {
    const groups = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    notifications.forEach((n) => {
        const d = new Date(n.created_at);
        d.setHours(0, 0, 0, 0);
        let key = 'Daha Eski';
        if (d.getTime() === today.getTime()) key = 'Bugün';
        else if (d.getTime() === yesterday.getTime()) key = 'Dün';

        if (!groups[key]) groups[key] = [];
        groups[key].push(n);
    });

    // Ensure ordering: Bugün → Dün → Daha Eski
    const ordered = {};
    if (groups['Bugün']) ordered['Bugün'] = groups['Bugün'];
    if (groups['Dün']) ordered['Dün'] = groups['Dün'];
    if (groups['Daha Eski']) ordered['Daha Eski'] = groups['Daha Eski'];
    return ordered;
}

export default function NotificationPanel({ isOpen, onClose, onCountUpdate }) {
    const [notifications, setNotifications] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [loading, setLoading] = useState(false);
    const panelRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setLoading(true);
            notificationsApi.getAll()
                .then(setNotifications)
                .catch(() => { })
                .finally(() => setLoading(false));
        }
    }, [isOpen]);

    // Close on click outside
    useEffect(() => {
        if (!isOpen) return;
        function handleClick(e) {
            if (panelRef.current && !panelRef.current.contains(e.target)) {
                onClose();
            }
        }
        // Delay to avoid immediate close
        const timer = setTimeout(() => {
            document.addEventListener('mousedown', handleClick);
        }, 100);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('mousedown', handleClick);
        };
    }, [isOpen, onClose]);

    // Close on Escape
    useEffect(() => {
        if (!isOpen) return;
        function handleKey(e) {
            if (e.key === 'Escape') onClose();
        }
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, [isOpen, onClose]);

    const handleMarkAsRead = async (id) => {
        try {
            await notificationsApi.markAsRead(id);
            setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: 1 } : n));
            onCountUpdate();
        } catch { }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await notificationsApi.markAllAsRead();
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
            onCountUpdate();
        } catch { }
    };
    const filtered = isOpen
        ? (selectedCategory === 'all'
            ? notifications
            : notifications.filter((n) => n.type === selectedCategory))
        : [];

    const unreadTotal = notifications.filter((n) => !n.is_read).length;

    const getCategoryCount = (cat) => {
        if (cat === 'all') return notifications.filter(n => !n.is_read).length;
        return notifications.filter((n) => n.type === cat && !n.is_read).length;
    };

    const grouped = groupByDate(filtered);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    key="notif-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed inset-0 z-50 flex items-start justify-end"
                    style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
                >
                    <motion.div
                        ref={panelRef}
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                        className="h-full w-full max-w-[900px] flex shadow-2xl"
                    >
                {/* ─── Left Sidebar ─── */}
                <div className="w-56 shrink-0 flex flex-col" style={{ background: '#0f1420' }}>
                    <div className="p-5 pb-1">
                        <h2 className="text-white font-semibold text-base">Gelen Kutusu</h2>
                        <p className="text-gray-500 text-xs mt-0.5">Bildirimlerinizi yönetin</p>
                    </div>

                    <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                        {categoryConfig.map((cat) => {
                            const Icon = cat.icon;
                            const count = getCategoryCount(cat.id);
                            const active = selectedCategory === cat.id;
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => setSelectedCategory(cat.id)}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150 ${active
                                        ? 'bg-blue-600 text-white'
                                        : 'text-gray-400 hover:text-gray-200 hover:bg-slate-700/5'
                                        }`}
                                >
                                    <Icon size={15} strokeWidth={1.5} />
                                    <span className="flex-1 text-left truncate">{cat.label}</span>
                                    {count > 0 && (
                                        <span className={`min-w-[20px] h-5 flex items-center justify-center rounded-full text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-red-500/20 text-red-400'
                                            }`}>
                                            {count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    <div className="p-3 border-t border-white/5">
                        <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-gray-500 hover:text-gray-300 hover:bg-slate-700/5 transition-colors">
                            <Settings size={15} strokeWidth={1.5} />
                            <span>Bildirim Ayarları</span>
                        </button>
                    </div>
                </div>

                {/* ─── Right Content ─── */}
                <div className="flex-1 flex flex-col" style={{ background: '#141a2a' }}>
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
                        <h3 className="text-white font-semibold text-base">Bildirim Akışı</h3>
                        <div className="flex items-center gap-3">
                            {unreadTotal > 0 && (
                                <button
                                    onClick={handleMarkAllAsRead}
                                    className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300 text-xs font-medium transition-colors"
                                >
                                    <CheckCheck size={14} />
                                    Tümünü okundu işaretle
                                </button>
                            )}
                            <button
                                onClick={onClose}
                                className="text-gray-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-700/5"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    {/* Notification List */}
                    <div className="flex-1 overflow-y-auto px-6 py-4">
                        {loading ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                            </div>
                        ) : filtered.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-gray-500">
                                <Bell size={40} strokeWidth={1} className="mb-3 text-gray-600" />
                                <p className="text-sm font-medium">Bildirim bulunamadı</p>
                                <p className="text-xs mt-1">Bu kategoride henüz bildirim yok.</p>
                            </div>
                        ) : (
                            Object.entries(grouped).map(([dateLabel, items]) => (
                                <div key={dateLabel} className="mb-6">
                                    <div className="flex items-center gap-3 mb-3">
                                        <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{dateLabel}</h4>
                                        <div className="flex-1 h-px bg-white/5" />
                                    </div>
                                    <div className="space-y-2">
                                        {items.map((notification, nIdx) => (
                                            <motion.button
                                                initial={{ opacity: 0, x: 20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ duration: 0.2, delay: nIdx * 0.04 }}
                                                key={notification.id}
                                                onClick={() => !notification.is_read && handleMarkAsRead(notification.id)}
                                                className={`w-full text-left group rounded-xl p-4 transition-all duration-200 border ${notification.is_read
                                                    ? 'bg-white/[0.02] border-white/5 hover:bg-slate-700/[0.04]'
                                                    : 'bg-white/[0.04] border-white/10 hover:bg-slate-700/[0.06]'
                                                    }`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getIconBgColor(notification.type)}`}>
                                                        {getNotificationIcon(notification.type)}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className={`text-[13px] font-medium ${notification.is_read ? 'text-gray-400' : 'text-white'}`}>
                                                                {notification.message}
                                                            </p>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                <span className="text-[11px] text-gray-600">{timeAgo(notification.created_at)}</span>
                                                                {!notification.is_read && (
                                                                    <span className="w-2 h-2 bg-blue-500 rounded-full shrink-0" />
                                                                )}
                                                            </div>
                                                        </div>
                                                        <p className="text-xs text-gray-500 mt-1">
                                                            {notification.type === 'warning' && 'Dikkat edilmesi gereken bir durum var.'}
                                                            {notification.type === 'error' && 'Bir sorun tespit edildi.'}
                                                            {notification.type === 'success' && 'İşlem başarıyla tamamlandı.'}
                                                            {notification.type === 'alert' && 'Hatırlatma.'}
                                                            {notification.type === 'info' && 'Bilgilendirme.'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </motion.button>
                                        ))}
                                    </div>
                                </div>
                            ))
                        )}

                        {filtered.length > 0 && (
                            <div className="text-center py-4">
                                <p className="text-xs text-gray-600">Tüm bildirimler gösteriliyor</p>
                            </div>
                        )}
                    </div>
                </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
