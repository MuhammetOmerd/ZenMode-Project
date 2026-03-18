'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { ToastProvider } from '@/components/shared/Toast'
import NotificationBell from '@/components/layout/NotificationBell'
import { useWorkspaceStore } from '@/stores/workspace-store'

function WorkspaceContextGuard({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const { clearActiveWorkspace, activeWorkspace } = useWorkspaceStore()

    useEffect(() => {
        // If navigating away from workspace routes, clear the workspace context
        if (!pathname.startsWith('/w/') && activeWorkspace) {
            clearActiveWorkspace()
        }
    }, [pathname, activeWorkspace, clearActiveWorkspace])

    return <>{children}</>
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <ToastProvider>
            <WorkspaceContextGuard>
                <div className="flex h-screen bg-[#f4f5f7]">
                    <Sidebar />
                    <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Top bar */}
                        <header className="h-12 shrink-0 bg-white border-b border-slate-200 flex items-center justify-end px-6 gap-2">
                            <NotificationBell />
                        </header>
                        <main className="flex-1 overflow-y-auto p-8 bg-[#f4f5f7]">
                            {children}
                        </main>
                    </div>
                </div>
            </WorkspaceContextGuard>
        </ToastProvider>
    )
}
