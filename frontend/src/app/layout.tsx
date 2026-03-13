import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
    title: 'ZenTeam - AI Powered Team Management',
    description: 'Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi',
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="tr" style={{ colorScheme: 'light' }}>
            <body className={inter.className} style={{ backgroundColor: '#f4f5f7', color: '#1e293b' }}>
                <Providers>
                    {children}
                </Providers>
            </body>
        </html>
    )
}
