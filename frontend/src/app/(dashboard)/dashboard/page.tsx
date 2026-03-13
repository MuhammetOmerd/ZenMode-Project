'use client'

import Link from 'next/link'
import { useAuthStore } from '@/stores/auth-store'
import { FileText, BrainCircuit, ArrowRight } from 'lucide-react'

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
                    <p className="text-yellow-400 font-medium">Henüz girilmedi</p>
                    <p className="text-sm text-muted-foreground mt-1">Günlük raporunu gir</p>
                </div>
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Puanlarım</h3>
                    <p className="text-3xl font-bold text-primary">0</p>
                    <p className="text-sm text-muted-foreground mt-1">Rozet kazanarak puan topla</p>
                </div>
            </div>

            {/* Modüller */}
            <div>
                <h2 className="text-xl font-bold mb-4">Modüller</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <Link href="/daily-evaluation" className="group">
                        <div className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 p-6 rounded-lg border border-blue-500/20 hover:border-blue-500/40 transition-all hover:shadow-lg hover:shadow-blue-500/5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-blue-500/10 rounded-lg">
                                    <FileText size={22} className="text-blue-400" />
                                </div>
                                <ArrowRight size={18} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            <h3 className="font-semibold text-lg mb-1">Gün Sonu Değerlendirme</h3>
                            <p className="text-sm text-muted-foreground">
                                Günlük rapor, performans takibi ve AI destekli analiz.
                            </p>
                        </div>
                    </Link>

                    <Link href="/teamai-hub" className="group">
                        <div className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 p-6 rounded-lg border border-purple-500/20 hover:border-purple-500/40 transition-all hover:shadow-lg hover:shadow-purple-500/5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="p-2.5 bg-purple-500/10 rounded-lg">
                                    <BrainCircuit size={22} className="text-purple-400" />
                                </div>
                                <ArrowRight size={18} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            <h3 className="font-semibold text-lg mb-1">TeamAI Hub</h3>
                            <p className="text-sm text-muted-foreground">
                                AI destekli proje yönetimi, iş akışı ve risk analizi.
                            </p>
                        </div>
                    </Link>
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
                        AI Asistan
                    </h3>
                    <p className="text-muted-foreground mb-4">
                        Görevlerini tamamladıkça AI sana önerilerde bulunacak ve performansını analiz edecek.
                    </p>
                    <div className="text-sm text-primary">
                        Başlamak için ilk görevini oluştur
                    </div>
                </div>
            </div>
        </div>
    )
}
