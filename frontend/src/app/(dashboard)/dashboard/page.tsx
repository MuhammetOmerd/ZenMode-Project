'use client'

import { useAuthStore } from '@/stores/auth-store'

export default function DashboardPage() {
    const { user } = useAuthStore()

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold">Dashboard</h1>
                {user && (
                    <p className="text-muted-foreground mt-1">
                        Hoş geldin, {user.full_name}!
                    </p>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Aktif Görevler</h3>
                    <p className="text-3xl font-bold text-primary">0</p>
                    <p className="text-sm text-muted-foreground mt-1">Henüz görev yok</p>
                </div>
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Bugünün Raporu</h3>
                    <p className="text-yellow-400 font-medium">⏳ Henüz girilmedi</p>
                    <p className="text-sm text-muted-foreground mt-1">Günlük raporunu gir</p>
                </div>
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Puanlarım</h3>
                    <p className="text-3xl font-bold text-primary">0</p>
                    <p className="text-sm text-muted-foreground mt-1">Rozet kazanarak puan topla</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-4">Son Aktiviteler</h3>
                    <div className="text-center py-8 text-muted-foreground">
                        <p>Henüz aktivite yok</p>
                    </div>
                </div>

                <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 p-6 rounded-lg border border-primary/20">
                    <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                        <span>✨</span> AI Asistan
                    </h3>
                    <p className="text-muted-foreground mb-4">
                        Görevlerini tamamladıkça AI sana önerilerde bulunacak ve performansını analiz edecek.
                    </p>
                    <div className="text-sm text-primary">
                        Başlamak için ilk görevini oluştur →
                    </div>
                </div>
            </div>
        </div>
    )
}
