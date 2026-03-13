'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
    LayoutDashboard,
    CheckSquare,
    FileText,
    Users,
    AlertTriangle,
    Trophy,
    Settings,
    LogOut,
    BrainCircuit,
    Activity,
    Network
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'

const navItems = [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/tasks', icon: CheckSquare, label: 'Görevler' },
    { href: '/daily-evaluation', icon: FileText, label: 'Gün Sonu Değerlendirme' },
    { href: '/team', icon: Users, label: 'Takım' },
    { href: '/risks', icon: AlertTriangle, label: 'Risk Analizi' },
    { href: '/health-matrix', icon: Activity, label: 'Sağlık Matrisi' },
    { href: '/workflow', icon: Network, label: 'İş Akışı & Bağımlılık' },
    { href: '/rewards', icon: Trophy, label: 'Ödüller' },
    { href: '/teamai-hub', icon: BrainCircuit, label: 'TeamAI Hub' },
]

export function Sidebar() {
    const pathname = usePathname()
    const router = useRouter()
    const { user, logout } = useAuthStore()

    const handleLogout = () => {
        logout()
        router.push('/')
    }

    return (
        <aside className="w-64 bg-secondary/30 border-r border-border flex flex-col">
            <div className="p-4 border-b border-border">
                <h2 className="text-xl font-bold text-primary">ZenTeam</h2>
            </div>

            <nav className="flex-1 p-4 space-y-2">
                {navItems.map((item) => {
                    const isActive = pathname === item.href
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition ${isActive
                                ? 'bg-primary text-primary-foreground'
                                : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
                                }`}
                        >
                            <item.icon size={20} />
                            <span>{item.label}</span>
                        </Link>
                    )
                })}
            </nav>

            <div className="p-4 border-t border-border space-y-2">
                {user && (
                    <div className="px-4 py-2 text-sm">
                        <p className="font-medium text-foreground">{user.full_name}</p>
                        <p className="text-muted-foreground text-xs truncate">{user.email}</p>
                    </div>
                )}

                <Link
                    href="/settings"
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition text-muted-foreground hover:text-foreground"
                >
                    <Settings size={20} />
                    <span>Ayarlar</span>
                </Link>

                <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-red-500/10 transition text-red-400"
                >
                    <LogOut size={20} />
                    <span>Çıkış Yap</span>
                </button>
            </div>
        </aside>
    )
}
