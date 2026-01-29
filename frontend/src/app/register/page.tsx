export default function RegisterPage() {
    return (
        <main className="min-h-screen flex items-center justify-center p-8">
            <div className="w-full max-w-md space-y-8">
                <div className="text-center">
                    <h1 className="text-3xl font-bold">Kayıt Ol</h1>
                    <p className="text-muted-foreground mt-2">Yeni bir ZenTeam hesabı oluşturun</p>
                </div>

                {/* TODO: Register form will be implemented */}
                <div className="bg-secondary/50 p-8 rounded-lg border border-border">
                    <form className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-2">Ad Soyad</label>
                            <input
                                type="text"
                                className="w-full p-3 bg-background border border-border rounded-lg"
                                placeholder="John Doe"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Email</label>
                            <input
                                type="email"
                                className="w-full p-3 bg-background border border-border rounded-lg"
                                placeholder="email@example.com"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-2">Şifre</label>
                            <input
                                type="password"
                                className="w-full p-3 bg-background border border-border rounded-lg"
                                placeholder="••••••••"
                            />
                        </div>
                        <button
                            type="submit"
                            className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-medium"
                        >
                            Kayıt Ol
                        </button>
                    </form>
                </div>
            </div>
        </main>
    )
}
