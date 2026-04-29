'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/api'

export function AnnouncementBanner() {
    const [message, setMessage] = useState<string | null>(null)
    const [visible, setVisible] = useState(true)

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const res = await api.get('/system/settings')
                if (res.data.announcement_message) {
                    setMessage(res.data.announcement_message)
                }
            } catch (err) {
                console.error('Failed to fetch system settings', err)
            }
        }
        fetchSettings()

        const handleSettingsUpdate = (e: CustomEvent) => {
            if (e.detail?.announcement_message !== undefined) {
                setMessage(e.detail.announcement_message || null)
                setVisible(true)
            }
        }

        window.addEventListener('system.settings_updated', handleSettingsUpdate as EventListener)
        return () => window.removeEventListener('system.settings_updated', handleSettingsUpdate as EventListener)
    }, [])

    if (!message || !visible) return null

    return (
        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-white shadow-md">
            <div className="flex items-center justify-between mx-auto max-w-7xl">
                <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-white/80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                    </svg>
                    <p className="text-sm font-medium">{message}</p>
                </div>
                <button 
                    onClick={() => setVisible(false)}
                    className="p-1 hover:bg-white/20 rounded-md transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>
    )
}
