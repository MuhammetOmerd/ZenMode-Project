import Link from 'next/link'

export default function Home() {
    return (
        <main className="min-h-screen flex flex-col items-center justify-center p-8">
            <div className="text-center space-y-8">
                <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-600 bg-clip-text text-transparent">
                    ZenTeam
                </h1>
                <p className="text-xl text-muted-foreground max-w-xl">
                    Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi
                </p>

                <div className="flex gap-4 justify-center">
                    <Link
                        href="/login"
                        className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition"
                    >
                        Giriş Yap
                    </Link>
                    <Link
                        href="/register"
                        className="px-6 py-3 border border-border rounded-lg font-medium hover:bg-secondary transition"
                    >
                        Kayıt Ol
                    </Link>
                </div>
            </div>
        </main>
    )
}
