export default function TasksPage() {
    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold">Görevler</h1>
                <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">
                    + Yeni Görev
                </button>
            </div>

            {/* TODO: Task list and AI suggestions */}
            <div className="bg-secondary/50 p-6 rounded-lg border border-border">
                <p className="text-muted-foreground text-center py-8">
                    Henüz görev bulunmuyor. Yeni bir görev oluşturun.
                </p>
            </div>

            {/* AI Önerileri Panel */}
            <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 p-6 rounded-lg border border-primary/20">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <span className="text-primary">✨</span> AI Önerileri
                </h3>
                <p className="text-muted-foreground">
                    Görev oluşturduğunuzda AI size kime atamanız gerektiği konusunda önerilerde bulunacak.
                </p>
            </div>
        </div>
    )
}
