'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const INDUSTRIES = [
    'Yazılım / Teknoloji',
    'Finans',
    'Sağlık',
    'Eğitim',
    'E-ticaret',
    'Diğer'
]

const TEAM_SIZES = [
    '1-5 kişi',
    '6-15 kişi',
    '16-50 kişi',
    '50+ kişi'
]

const MODULES = [
    { id: 'daily_report', label: 'Gün Sonu Değerlendirme' },
    { id: 'task_assignment', label: 'Görev Ataması (AI)' },
    { id: 'team_profiles', label: 'Ekip Profilleri' },
    { id: 'risk_simulator', label: 'Risk Simülatörü' },
    { id: 'rewards', label: 'Ödül Sistemi' },
]

export default function OnboardingPage() {
    const router = useRouter()
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        industry: INDUSTRIES[0],
        teamSize: TEAM_SIZES[0],
        modules: MODULES.map(m => m.id),
    })

    const handleModuleToggle = (moduleId: string) => {
        setFormData(prev => ({
            ...prev,
            modules: prev.modules.includes(moduleId)
                ? prev.modules.filter(m => m !== moduleId)
                : [...prev.modules, moduleId]
        }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)

        try {
            // TODO: Save onboarding data to backend
            // await api.post('/onboarding', formData)

            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 500))

            // Redirect to dashboard
            router.push('/tasks')
        } catch (error) {
            console.error('Onboarding error:', error)
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <main className="min-h-screen flex items-center justify-center p-8">
            <div className="w-full max-w-2xl space-y-8">
                <div className="text-center">
                    <h1 className="text-3xl font-bold">Hoş Geldiniz! 🎉</h1>
                    <p className="text-muted-foreground mt-2">
                        Önce birkaç soru soralım ki sistemi size göre ayarlayalım.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="bg-secondary/50 p-8 rounded-lg border border-border">
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium mb-2">Sektörünüz nedir?</label>
                            <select
                                value={formData.industry}
                                onChange={(e) => setFormData(prev => ({ ...prev, industry: e.target.value }))}
                                className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                {INDUSTRIES.map(industry => (
                                    <option key={industry} value={industry}>{industry}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Ekip büyüklüğünüz?</label>
                            <select
                                value={formData.teamSize}
                                onChange={(e) => setFormData(prev => ({ ...prev, teamSize: e.target.value }))}
                                className="w-full p-3 bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                {TEAM_SIZES.map(size => (
                                    <option key={size} value={size}>{size}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Hangi modülleri kullanmak istiyorsunuz?</label>
                            <div className="space-y-2">
                                {MODULES.map((module) => (
                                    <label key={module.id} className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={formData.modules.includes(module.id)}
                                            onChange={() => handleModuleToggle(module.id)}
                                            className="w-4 h-4 rounded border-border bg-background text-primary focus:ring-primary"
                                        />
                                        <span>{module.label}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition disabled:opacity-50"
                        >
                            {isSubmitting ? 'Hazırlanıyor...' : 'Başlayalım →'}
                        </button>
                    </div>
                </form>
            </div>
        </main>
    )
}
