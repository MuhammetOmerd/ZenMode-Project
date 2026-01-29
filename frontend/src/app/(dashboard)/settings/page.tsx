'use client'

import { useState } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function SettingsPage() {
    const { user, logout } = useAuthStore()
    const [isSaving, setIsSaving] = useState(false)
    const [formData, setFormData] = useState({
        full_name: user?.full_name || '',
        email: user?.email || '',
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSaving(true)

        try {
            // TODO: Implement profile update API
            await new Promise(resolve => setTimeout(resolve, 500))
            alert('Profil güncellendi!')
        } catch (error) {
            console.error(error)
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div className="space-y-8 max-w-2xl">
            <div>
                <h1 className="text-3xl font-bold">Ayarlar</h1>
                <p className="text-muted-foreground mt-1">Hesap ve uygulama ayarlarınızı yönetin</p>
            </div>

            {/* Profile Settings */}
            <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                <h2 className="text-xl font-semibold mb-4">Profil Bilgileri</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <Input
                        label="Ad Soyad"
                        value={formData.full_name}
                        onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                    />
                    <Input
                        label="Email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    />
                    <Button type="submit" isLoading={isSaving}>
                        Kaydet
                    </Button>
                </form>
            </div>

            {/* Password Change */}
            <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                <h2 className="text-xl font-semibold mb-4">Şifre Değiştir</h2>
                <form className="space-y-4">
                    <Input
                        label="Mevcut Şifre"
                        type="password"
                        placeholder="••••••••"
                    />
                    <Input
                        label="Yeni Şifre"
                        type="password"
                        placeholder="••••••••"
                    />
                    <Input
                        label="Yeni Şifre (Tekrar)"
                        type="password"
                        placeholder="••••••••"
                    />
                    <Button type="submit" variant="secondary">
                        Şifreyi Güncelle
                    </Button>
                </form>
            </div>

            {/* Notifications */}
            <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                <h2 className="text-xl font-semibold mb-4">Bildirim Ayarları</h2>
                <div className="space-y-3">
                    {[
                        { id: 'email_tasks', label: 'Görev atamaları için email bildirimi' },
                        { id: 'email_reports', label: 'Günlük rapor hatırlatması' },
                        { id: 'email_badges', label: 'Yeni rozet kazandığımda' },
                    ].map((item) => (
                        <label key={item.id} className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                defaultChecked
                                className="w-4 h-4 rounded border-border bg-background text-primary focus:ring-primary"
                            />
                            <span>{item.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Danger Zone */}
            <div className="bg-red-500/10 p-6 rounded-lg border border-red-500/30">
                <h2 className="text-xl font-semibold mb-4 text-red-400">Tehlikeli Bölge</h2>
                <div className="flex items-center justify-between">
                    <div>
                        <p className="font-medium">Çıkış Yap</p>
                        <p className="text-sm text-muted-foreground">Tüm oturumlardan çıkış yapın</p>
                    </div>
                    <Button variant="destructive" onClick={logout}>
                        Çıkış Yap
                    </Button>
                </div>
            </div>
        </div>
    )
}
