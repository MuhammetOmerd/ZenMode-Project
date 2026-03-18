import { Sidebar } from '@/components/layout/sidebar'
import { ToastProvider } from '@/components/shared/Toast'
import NotificationBell from '@/components/layout/NotificationBell'

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <ToastProvider>
            <div className="flex h-screen bg-[#f4f5f7] dark:bg-[#0b1120]">
                <Sidebar />
                <div className="flex-1 flex flex-col overflow-hidden">
                    {/* Top bar */}
                    <header className="h-12 shrink-0 bg-white dark:bg-[#0f1629] border-b border-slate-200 dark:border-slate-800 flex items-center justify-end px-6 gap-2">
                        <NotificationBell />
                    </header>
                    <main className="flex-1 overflow-y-auto p-8 bg-[#f4f5f7] dark:bg-[#0b1120]">
                        {children}
                    </main>
                </div>
            </div>
        </ToastProvider>
    )
}
