import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers'
import { AnnouncementBanner } from '@/components/AnnouncementBanner'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
    title: 'ZenTeam - AI Powered Team Management',
    description: 'Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi',
    openGraph: {
        title: 'ZenTeam - AI Powered Team Management',
        description: 'Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi',
        type: 'website',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'ZenTeam - AI Powered Team Management',
        description: 'Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi',
    },
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="tr" suppressHydrationWarning data-scroll-behavior="smooth">
            <head>
                <script
                    dangerouslySetInnerHTML={{
                        __html: `(function(){try{var t=localStorage.getItem('zenteam-theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;if(t==='dark'||(t==='system'&&d)){document.documentElement.classList.add('dark');}}catch(e){}})();`,
                    }}
                />
            </head>
            <body className={inter.className}>
                <Providers>
                    <AnnouncementBanner />
                    {children}
                </Providers>
            </body>
        </html>
    )
}
