'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Menu } from 'lucide-react'
import { Sidebar } from '@/components/layout/sidebar'
import NotificationBell from '@/components/layout/NotificationBell'
import CalendarWidget from '@/components/layout/CalendarWidget'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useAuthStore } from '@/stores/auth-store'
import { useRealtimeStore } from '@/stores/realtime-store'
import PresenceBar from '@/components/layout/PresenceBar'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'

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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace?.id, token])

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
    if (pathname === '/workspaces' && activeWorkspace) {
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <ErrorBoundary>
      <WorkspaceContextGuard>
        <RealtimeProvider>
          <div className="flex h-screen bg-[#f4f5f7] dark:bg-[#09090b] overflow-hidden">
            <Sidebar
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
            <div className="flex-1 flex flex-col overflow-hidden min-w-0">
              {/* Top bar */}
              <header className="h-12 shrink-0 bg-white dark:bg-[#0c0c0f] border-b border-slate-200 dark:border-white/[0.05] flex items-center px-4 gap-3">
                {/* Hamburger — sadece mobilde görünür */}
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                  aria-label="Menüyü aç"
                >
                  <Menu size={20} />
                </button>

                <PresenceBar />
                <div className="ml-auto flex items-center gap-1">
                  <CalendarWidget />
                  <NotificationBell />
                </div>
              </header>
              <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-[#f4f5f7] dark:bg-[#09090b]">
                {children}
              </main>
            </div>
          </div>
        </RealtimeProvider>
      </WorkspaceContextGuard>
    </ErrorBoundary>
  )
}
