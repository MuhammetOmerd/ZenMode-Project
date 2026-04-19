'use client'

import React from 'react'
import { AlertTriangle } from 'lucide-react'

interface Props {
    children: React.ReactNode
}

interface State {
    hasError: boolean
    error?: Error
}

export class ErrorBoundary extends React.Component<Props, State> {
    constructor(props: Props) {
        super(props)
        this.state = { hasError: false }
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error }
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('ErrorBoundary caught:', error, info)
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-background p-8">
                    <div className="text-center space-y-4 max-w-md">
                        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto">
                            <AlertTriangle size={28} className="text-red-500" />
                        </div>
                        <h2 className="text-xl font-bold">Bir şeyler ters gitti</h2>
                        <p className="text-muted-foreground text-sm">
                            Beklenmedik bir hata oluştu. Sayfayı yenilemeyi dene.
                        </p>
                        {this.state.error && (
                            <p className="text-xs text-muted-foreground font-mono bg-secondary/50 p-3 rounded-lg text-left break-all">
                                {this.state.error.message}
                            </p>
                        )}
                        <div className="flex gap-3 justify-center">
                            <button
                                onClick={() => this.setState({ hasError: false })}
                                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition"
                            >
                                Tekrar Dene
                            </button>
                            <button
                                onClick={() => window.location.reload()}
                                className="px-4 py-2 border border-border rounded-lg text-sm font-medium hover:bg-secondary transition"
                            >
                                Sayfayı Yenile
                            </button>
                        </div>
                    </div>
                </div>
            )
        }

        return this.props.children
    }
}
