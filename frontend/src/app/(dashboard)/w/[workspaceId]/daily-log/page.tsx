'use client'

import { AppProvider } from '@/components/daily-evaluation/context/AppContext'
import { DailyLogView } from '@/components/daily-evaluation/DailyLogView'

export default function WorkspaceDailyLogPage() {
    return (
        <AppProvider>
            <DailyLogView />
        </AppProvider>
    )
}
