export default function RisksPage() {
    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold">Risk Analizi</h1>

            {/* TODO: Risk assessment and simulation */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold mb-4">⚠️ Potansiyel Riskler</h3>
                    <p className="text-muted-foreground">
                        Henüz risk analizi yapılmadı. Yeterli veri toplandığında AI size olası riskleri gösterecek.
                    </p>
                </div>

                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold mb-4">🎯 Kritik Yol</h3>
                    <p className="text-muted-foreground">
                        Proje kritik yolu analizi burada görünecek.
                    </p>
                </div>
            </div>

            {/* Risk Simülatörü */}
            <div className="bg-gradient-to-r from-red-500/10 to-orange-500/10 p-6 rounded-lg border border-red-500/20">
                <h3 className="font-semibold mb-2">🔮 Risk Simülatörü</h3>
                <p className="text-muted-foreground mb-4">
                    Farklı senaryoları simüle ederek olası sorunları önceden görün.
                </p>
                <button className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg border border-red-500/30">
                    Simülasyon Başlat
                </button>
            </div>
        </div>
    )
}
