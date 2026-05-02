'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { AuthProvider } from './auth-provider'
import { ToastProvider } from './shared/Toast'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { ThemeSync } from './ThemeSync'

export function Providers({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 60 * 1000,
                retry: 1,
            },
        },
    }))

    return (
        <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <ToastProvider>
                    <ThemeSync />
                    <AuthProvider>
                        {children}
                    </AuthProvider>
                </ToastProvider>
            </QueryClientProvider>
        </ErrorBoundary>
    )
}
