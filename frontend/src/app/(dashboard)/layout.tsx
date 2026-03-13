import { Sidebar } from '@/components/layout/sidebar'
import { ToastProvider } from '@/components/teamai-hub/components/Toast'

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <ToastProvider>
            <div className="flex h-screen bg-[#f4f5f7]">
                <Sidebar />
                <main className="flex-1 overflow-y-auto p-8 bg-[#f4f5f7]">
                    {children}
                </main>
            </div>
        </ToastProvider>
    )
}
