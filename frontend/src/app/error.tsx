'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    useEffect(() => {
        console.error(error)
    }, [error])

    return (
        <div className="min-h-screen flex items-center justify-center p-8">
            <div className="text-center space-y-6">
                <div className="text-6xl">💥</div>
                <h1 className="text-3xl font-bold">Bir şeyler yanlış gitti</h1>
                <p className="text-muted-foreground max-w-md">
                    Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin veya ana sayfaya dönün.
                </p>
                <div className="flex gap-4 justify-center">
                    <button
                        onClick={reset}
                        className="px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition"
                    >
                        Tekrar Dene
                    </button>
                    <Link
                        href="/"
                        className="px-6 py-3 border border-border rounded-lg font-medium hover:bg-secondary transition"
                    >
                        Ana Sayfa
                    </Link>
                </div>
            </div>
        </div>
    )
}
