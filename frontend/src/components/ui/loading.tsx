import { cn } from '@/lib/utils'

interface LoadingProps {
    size?: 'sm' | 'md' | 'lg'
    className?: string
    text?: string
}

const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-4',
    lg: 'w-12 h-12 border-4',
}

export function Loading({ size = 'md', className, text }: LoadingProps) {
    return (
        <div className={cn('flex flex-col items-center justify-center gap-2', className)}>
            <div
                className={cn(
                    'rounded-full border-primary border-t-transparent animate-spin',
                    sizes[size]
                )}
            />
            {text && <p className="text-sm text-muted-foreground">{text}</p>}
        </div>
    )
}

export function PageLoading() {
    return (
        <div className="min-h-screen flex items-center justify-center">
            <Loading size="lg" text="Yükleniyor..." />
        </div>
    )
}

export function InlineLoading() {
    return <Loading size="sm" className="inline-flex" />
}
