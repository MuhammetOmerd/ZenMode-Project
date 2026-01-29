export default function DashboardPage() {
    return (
        <div className="space-y-8">
            <h1 className="text-3xl font-bold">Dashboard</h1>

            {/* TODO: Dashboard widgets will be implemented */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Aktif Görevler</h3>
                    <p className="text-3xl font-bold text-primary">0</p>
                </div>
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Bugünün Raporu</h3>
                    <p className="text-muted-foreground">Henüz girilmedi</p>
                </div>
                <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                    <h3 className="font-semibold text-lg mb-2">Puanlarım</h3>
                    <p className="text-3xl font-bold text-primary">0</p>
                </div>
            </div>
        </div>
    )
}
