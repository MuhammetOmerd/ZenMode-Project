import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
    return (
        <div className={cn('animate-pulse rounded-md bg-slate-200 dark:bg-slate-700', className)} />
    )
}

export function CardSkeleton() {
    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl p-6 space-y-3 border border-slate-200 dark:border-slate-700">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-3 w-1/4" />
        </div>
    )
}

export function TableRowSkeleton() {
    return (
        <div className="flex gap-4 items-center py-3 px-4">
            <Skeleton className="h-8 w-8 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
        </div>
    )
}

export function KanbanColumnSkeleton() {
    return (
        <div className="w-72 shrink-0 space-y-3">
            <Skeleton className="h-8 w-32 rounded-lg" />
            {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-4 space-y-2 border border-slate-200 dark:border-slate-700">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <div className="flex gap-2 pt-1">
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-5 w-12 rounded-full" />
                    </div>
                </div>
            ))}
        </div>
    )
}

export function DashboardSkeleton() {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <CardSkeleton key={i} />
                ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-6 space-y-4 border border-slate-200 dark:border-slate-700">
                        <Skeleton className="h-4 w-1/3" />
                        {Array.from({ length: 4 }).map((_, j) => (
                            <TableRowSkeleton key={j} />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    )
}
