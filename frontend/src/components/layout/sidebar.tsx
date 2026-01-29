import Link from 'next/link'
import {
    LayoutDashboard,
    CheckSquare,
    FileText,
    Users,
    AlertTriangle,
    Trophy,
    Settings
} from 'lucide-react'

const navItems = [
    { href: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/tasks', icon: CheckSquare, label: 'Görevler' },
    { href: '/daily-report', icon: FileText, label: 'Günlük Rapor' },
    { href: '/team', icon: Users, label: 'Takım' },
    { href: '/risks', icon: AlertTriangle, label: 'Risk Analizi' },
    { href: '/rewards', icon: Trophy, label: 'Ödüller' },
]

export function Sidebar() {
    return (
        <aside className="w-64 bg-secondary/30 border-r border-border p-4">
            <div className="mb-8">
                <h2 className="text-xl font-bold text-primary">ZenTeam</h2>
            </div>

            <nav className="space-y-2">
                {navItems.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition text-muted-foreground hover:text-foreground"
                    >
                        <item.icon size={20} />
                        <span>{item.label}</span>
                    </Link>
                ))}
            </nav>

            <div className="absolute bottom-4 left-4 right-4">
                <Link
                    href="/settings"
                    className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-secondary transition text-muted-foreground"
                >
                    <Settings size={20} />
                    <span>Ayarlar</span>
                </Link>
            </div>
        </aside>
    )
}
