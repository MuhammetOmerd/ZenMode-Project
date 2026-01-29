export default function OnboardingPage() {
    return (
        <main className="min-h-screen flex items-center justify-center p-8">
            <div className="w-full max-w-2xl space-y-8">
                <div className="text-center">
                    <h1 className="text-3xl font-bold">Hoş Geldiniz! 🎉</h1>
                    <p className="text-muted-foreground mt-2">
                        Önce birkaç soru soralım ki sistemi size göre ayarlayalım.
                    </p>
                </div>

                {/* TODO: Onboarding wizard steps */}
                <div className="bg-secondary/50 p-8 rounded-lg border border-border">
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium mb-2">Sektörünüz nedir?</label>
                            <select className="w-full p-3 bg-background border border-border rounded-lg">
                                <option>Yazılım / Teknoloji</option>
                                <option>Finans</option>
                                <option>Sağlık</option>
                                <option>Eğitim</option>
                                <option>E-ticaret</option>
                                <option>Diğer</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Ekip büyüklüğünüz?</label>
                            <select className="w-full p-3 bg-background border border-border rounded-lg">
                                <option>1-5 kişi</option>
                                <option>6-15 kişi</option>
                                <option>16-50 kişi</option>
                                <option>50+ kişi</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Hangi modülleri kullanmak istiyorsunuz?</label>
                            <div className="space-y-2">
                                {[
                                    'Gün Sonu Değerlendirme',
                                    'Görev Ataması (AI)',
                                    'Ekip Profilleri',
                                    'Risk Simülatörü',
                                    'Ödül Sistemi'
                                ].map((module) => (
                                    <label key={module} className="flex items-center gap-2">
                                        <input type="checkbox" className="rounded" defaultChecked />
                                        <span>{module}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <button className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-medium">
                            Başlayalım →
                        </button>
                    </div>
                </div>
            </div>
        </main>
    )
}
