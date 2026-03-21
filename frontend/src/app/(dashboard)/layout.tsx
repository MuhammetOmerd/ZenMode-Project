'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { ToastProvider } from '@/components/shared/Toast'
import NotificationBell from '@/components/layout/NotificationBell'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useAuthStore } from '@/stores/auth-store'
import { useRealtimeStore } from '@/stores/realtime-store'
import PresenceBar from '@/components/layout/PresenceBar'

// ── Realtime connection initialiser ─────────────────────────────
function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { activeWorkspace } = useWorkspaceStore()
  const { token } = useAuthStore()
  const { connect, disconnect } = useRealtimeStore()

  useEffect(() => {
    if (activeWorkspace?.id && token) {
      connect(activeWorkspace.id, token)
    }
    return () => {
      // Do NOT disconnect on every re-render — only when workspace changes
    }
  // Reconnect whenever the active workspace or token changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace?.id, token])

  // Clean up on unmount (user logs out / navigates away from dashboard)
  useEffect(() => {
    return () => disconnect()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <>{children}</>
}

// ── Workspace context guard ──────────────────────────────────────
function WorkspaceContextGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { clearActiveWorkspace, activeWorkspace } = useWorkspaceStore()

  useEffect(() => {
    if (!pathname.startsWith('/w/') && activeWorkspace) {
      clearActiveWorkspace()
    }
  }, [pathname, activeWorkspace, clearActiveWorkspace])

  return <>{children}</>
}

// ── Dashboard layout ─────────────────────────────────────────────
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ToastProvider>
      <WorkspaceContextGuard>
        <RealtimeProvider>
          <div className="flex h-screen bg-[#f4f5f7]">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Top bar */}
              <header className="h-12 shrink-0 bg-white border-b border-slate-200 flex items-center justify-between px-6 gap-2">
                <PresenceBar />
                <NotificationBell />
              </header>
              <main className="flex-1 overflow-y-auto p-8 bg-[#f4f5f7]">
                {children}
              </main>
            </div>
          </div>
        </RealtimeProvider>
      </WorkspaceContextGuard>
    </ToastProvider>
  )
}
