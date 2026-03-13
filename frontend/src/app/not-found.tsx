import Link from 'next/link'

export default function NotFound() {
    return (
        <div className="min-h-screen flex items-center justify-center p-8">
            <div className="text-center space-y-6">
                <div className="text-8xl font-bold text-primary">404</div>
                <h1 className="text-3xl font-bold">Sayfa Bulunamadı</h1>
                <p className="text-muted-foreground max-w-md">
                    Aradığınız sayfa mevcut değil veya taşınmış olabilir.
                </p>
                <Link
                    href="/"
                    className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition"
                >
                    Ana Sayfaya Dön
                </Link>
            </div>
        </div>
    )
}
