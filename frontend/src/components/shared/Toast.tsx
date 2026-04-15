'use client'

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '@/stores/toast-store';

/** Milliseconds a toast stays on screen when no duration is specified. */
const DEFAULT_TOAST_DURATION_MS = 3500;

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
    id: string;
    type: ToastType;
    message: string;
    duration?: number;
}

interface ToastProviderProps {
    children: React.ReactNode;
}

interface ToastItemProps {
    toast: Toast;
    onRemove: () => void;
}

// Hook for components to trigger toasts
export function useToast() {
    const { showToast, removeToast } = useToastStore()
    return { showToast, removeToast }
}

// Provider is now just a renderer — state lives in Zustand
export function ToastProvider({ children }: ToastProviderProps) {
    const { toasts, removeToast } = useToastStore()

    return (
        <>
            {children}
            <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3">
                <AnimatePresence>
                    {toasts.map((toast) => (
                        <ToastItem key={toast.id} toast={toast} onRemove={() => removeToast(toast.id)} />
                    ))}
                </AnimatePresence>
            </div>
        </>
    );
}

function ToastItem({ toast, onRemove }: ToastItemProps) {
    const [progress, setProgress] = useState(100);
    const timerRef = useRef<number | null>(null);
    const startRef = useRef(Date.now());
    // Use a ref so the timer effect never re-runs due to onRemove changing
    // (onRemove is a new arrow fn every render, but its identity doesn't matter)
    const onRemoveRef = useRef(onRemove);
    onRemoveRef.current = onRemove;
    const duration = toast.duration ?? DEFAULT_TOAST_DURATION_MS;

    useEffect(() => {
        startRef.current = Date.now();
        const tick = () => {
            const elapsed = Date.now() - startRef.current;
            const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
            setProgress(remaining);
            if (remaining <= 0) {
                onRemoveRef.current();
                return;
            }
            timerRef.current = requestAnimationFrame(tick);
        };
        timerRef.current = requestAnimationFrame(tick);
        return () => {
            if (timerRef.current) cancelAnimationFrame(timerRef.current);
        };
    }, [duration]); // duration-only: timer never resets when other toasts appear

    const icons: Record<ToastType, React.ReactNode> = {
        success: <CheckCircle2 className="text-emerald-500" size={20} />,
        error: <XCircle className="text-red-500" size={20} />,
        warning: <AlertCircle className="text-amber-500" size={20} />,
        info: <Info className="text-blue-500" size={20} />
    };

    const bgs: Record<ToastType, string> = {
        success: 'bg-emerald-500/10 border-emerald-500/20',
        error: 'bg-red-500/10 border-red-500/20',
        warning: 'bg-amber-500/10 border-amber-500/20',
        info: 'bg-blue-500/10 border-blue-500/20'
    };

    const progressColors: Record<ToastType, string> = {
        success: 'bg-emerald-500',
        error: 'bg-red-500',
        warning: 'bg-amber-500',
        info: 'bg-blue-500'
    };

    const type: ToastType = (toast.type in bgs ? toast.type : 'info') as ToastType;

    return (
        <motion.div
            initial={{ opacity: 0, x: 80, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1, transition: { type: 'spring', damping: 25, stiffness: 300 } }}
            exit={{ opacity: 0, x: 80, scale: 0.95, transition: { duration: 0.2 } }}
            className={`relative flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md min-w-[300px] max-w-md overflow-hidden ${bgs[type]}`}
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
        >
            {icons[type]}
            <p className="flex-1 text-sm font-medium text-slate-200">{toast.message}</p>
            <button onClick={onRemove} className="text-slate-400 hover:text-white transition-colors">
                <X size={16} />
            </button>
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-800/50">
                <div
                    className={`h-full ${progressColors[type]} transition-none`}
                    style={{ width: `${progress}%` }}
                />
            </div>
        </motion.div>
    );
}
