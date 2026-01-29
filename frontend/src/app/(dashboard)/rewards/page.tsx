export default function RewardsPage() {
    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold">Ödüller & Rozetler</h1>

            {/* Points Summary */}
            <div className="bg-gradient-to-r from-yellow-500/20 to-amber-500/20 p-6 rounded-lg border border-yellow-500/30">
                <div className="flex justify-between items-center">
                    <div>
                        <h3 className="text-lg text-yellow-400">Toplam Puanınız</h3>
                        <p className="text-4xl font-bold">0</p>
                    </div>
                    <div className="text-6xl">🏆</div>
                </div>
            </div>

            {/* Badges */}
            <div>
                <h2 className="text-xl font-semibold mb-4">Rozetleriniz</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {['🌟 Ayın Elemanı', '🤝 Takım Oyuncusu', '⚡ Hızlı Çözücü', '🎯 Tutarlı Performans'].map((badge) => (
                        <div key={badge} className="bg-secondary/30 p-4 rounded-lg border border-border text-center opacity-50">
                            <div className="text-3xl mb-2">{badge.split(' ')[0]}</div>
                            <p className="text-sm text-muted-foreground">{badge.split(' ').slice(1).join(' ')}</p>
                            <p className="text-xs text-muted-foreground mt-1">Kilitli</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Leaderboard */}
            <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                <h3 className="font-semibold mb-4">📊 Liderlik Tablosu</h3>
                <p className="text-muted-foreground text-center py-4">
                    Takım üyeleri eklendikten sonra liderlik tablosu görünecek.
                </p>
            </div>
        </div>
    )
}
