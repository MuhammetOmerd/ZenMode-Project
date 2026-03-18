'use client'

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const showToast = useCallback((message, type = 'info', duration = 3500) => {
        const id = Date.now().toString();
        setToasts((prev) => [...prev, { id, message, type, duration }]);
    }, []);

    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={{ showToast, removeToast }}>
            {children}
            <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
                <AnimatePresence>
                    {toasts.map((toast) => (
                        <ToastItem key={toast.id} toast={toast} onRemove={() => removeToast(toast.id)} />
                    ))}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    );
}

function ToastItem({ toast, onRemove }) {
    const [progress, setProgress] = useState(100);
    const timerRef = useRef(null);
    const startRef = useRef(Date.now());
    const duration = toast.duration || 3500;

    useEffect(() => {
        startRef.current = Date.now();
        const tick = () => {
            const elapsed = Date.now() - startRef.current;
            const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
            setProgress(remaining);
            if (remaining <= 0) {
                onRemove();
                return;
            }
            timerRef.current = requestAnimationFrame(tick);
        };
        timerRef.current = requestAnimationFrame(tick);
        return () => {
            if (timerRef.current) cancelAnimationFrame(timerRef.current);
        };
    }, [duration, onRemove]);

    const icons = {
        success: <CheckCircle2 className="text-emerald-500" size={20} />,
        error: <XCircle className="text-red-500" size={20} />,
        warning: <AlertCircle className="text-amber-500" size={20} />,
        info: <Info className="text-blue-500" size={20} />
    };

    const bgs = {
        success: 'bg-emerald-500/10 border-emerald-500/20',
        error: 'bg-red-500/10 border-red-500/20',
        warning: 'bg-amber-500/10 border-amber-500/20',
        info: 'bg-blue-500/10 border-blue-500/20'
    };

    const progressColors = {
        success: 'bg-emerald-500',
        error: 'bg-red-500',
        warning: 'bg-amber-500',
        info: 'bg-blue-500'
    };

    return (
        <motion.div
            initial={{ opacity: 0, x: 80, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1, transition: { type: 'spring', damping: 25, stiffness: 300 } }}
            exit={{ opacity: 0, x: 80, scale: 0.95, transition: { duration: 0.2 } }}
            className={`relative flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md min-w-[300px] max-w-md overflow-hidden ${bgs[toast.type] || bgs.info}`}
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
        >
            {icons[toast.type] || icons.info}
            <p className="flex-1 text-sm font-medium text-slate-200">{toast.message}</p>
            <button onClick={onRemove} className="text-slate-400 hover:text-white transition-colors">
                <X size={16} />
            </button>
            {/* Progress bar */}
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-800/50">
                <div
                    className={`h-full ${progressColors[toast.type] || progressColors.info} transition-none`}
                    style={{ width: `${progress}%` }}
                />
            </div>
        </motion.div>
    );
}
