export default function DailyReportPage() {
    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold">Günlük Rapor</h1>

            {/* TODO: Daily report form with AI validation */}
            <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                <form className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-2">Bugün ne yaptınız?</label>
                        <textarea
                            className="w-full p-3 bg-background border border-border rounded-lg min-h-32"
                            placeholder="Bugün tamamladığınız görevleri ve çalışmalarınızı detaylı olarak yazın..."
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-2">Tamamlanan Görevler</label>
                        <div className="text-muted-foreground text-sm">
                            {/* TODO: Task selection */}
                            Görevleriniz yüklenecek...
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium"
                    >
                        Raporu Gönder
                    </button>
                </form>
            </div>

            {/* AI Feedback Panel */}
            <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 p-6 rounded-lg border border-yellow-500/20">
                <h3 className="font-semibold mb-2">🤖 AI Değerlendirmesi</h3>
                <p className="text-muted-foreground">
                    Raporunuzu gönderdikten sonra AI değerlendirmesi burada görünecek.
                </p>
            </div>
        </div>
    )
}
