export default function TeamPage() {
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold">Takım</h1>
                <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">
                    + Üye Ekle
                </button>
            </div>

            {/* TODO: Team members list with profiles */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-secondary/50 p-6 rounded-lg border border-border text-center">
                    <div className="w-16 h-16 bg-primary/20 rounded-full mx-auto mb-4 flex items-center justify-center">
                        <span className="text-2xl">👤</span>
                    </div>
                    <p className="text-muted-foreground">Takım üyeleri yüklenecek...</p>
                </div>
            </div>

            {/* Profil Analizi */}
            <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 p-6 rounded-lg border border-green-500/20">
                <h3 className="font-semibold mb-2">📊 Ekip Profil Analizi</h3>
                <p className="text-muted-foreground">
                    Ekip üyelerinin beceri ve performans analizleri burada görünecek.
                </p>
            </div>
        </div>
    )
}
