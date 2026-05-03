'use client'

import { useState, useEffect } from 'react'
import {
    ChevronLeft, ChevronRight, Calendar, CheckSquare,
    GitBranch, Clock, AlertTriangle, Loader2,
} from 'lucide-react'
import { tasksApi, sprintsApi } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'

interface CalendarTask {
    id: string
    title: string
    priority: string
    column_id: string | null
    due_date: string | null
}

interface CalendarSprint {
    id: string
    name: string
    start_date: string
    end_date: string
    status: string
}

const PRIORITY_COLOR: Record<string, string> = {
    urgent: 'bg-red-100 text-red-700 border-red-200',
    high:   'bg-orange-100 text-orange-700 border-orange-200',
    medium: 'bg-amber-100 text-amber-700 border-amber-200',
    low:    'bg-blue-100 text-blue-700 border-blue-200',
}

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const MONTHS = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
]

function isSameDay(a: Date, b: Date) {
    return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
}

function dateInRange(date: Date, start: Date, end: Date) {
    const d = date.getTime()
    return d >= start.setHours(0,0,0,0) && d <= end.setHours(23,59,59,999)
}

export default function CalendarPage() {
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id || ''

    const today = new Date()
    const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
    const [tasks, setTasks] = useState<CalendarTask[]>([])
    const [sprints, setSprints] = useState<CalendarSprint[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedDay, setSelectedDay] = useState<Date | null>(null)

    useEffect(() => {
        loadData()
    }, [teamId])

    const loadData = async () => {
        setLoading(true)
        try {
            const [taskData, sprintData] = await Promise.allSettled([
                tasksApi.list(teamId, { limit: 200 }),
                sprintsApi.list(teamId),
            ])
            const rawTasks = taskData.status === 'fulfilled' && Array.isArray(taskData.value) ? taskData.value : []
            const rawSprints = sprintData.status === 'fulfilled' ? (Array.isArray(sprintData.value) ? sprintData.value : []) : []
            const calendarTasks: CalendarTask[] = (rawTasks as any[])
                .filter((t) => t?.due_date)
                .map((t) => ({
                    id: String(t.id),
                    title: String(t.title ?? ''),
                    priority: String(t.priority ?? 'medium'),
                    column_id: t.column_id ?? null,
                    due_date: String(t.due_date),
                }))
            setTasks(calendarTasks)
            setSprints(rawSprints)
        } finally {
            setLoading(false)
        }
    }

    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    const firstDay = new Date(year, month, 1)
    // Monday-first: 0=Mon,...,6=Sun
    const startOffset = (firstDay.getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1))
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1))

    const getTasksForDay = (day: number) => {
        const date = new Date(year, month, day)
        return tasks.filter(t => {
            if (!t.due_date) return false
            return isSameDay(new Date(t.due_date), date)
        })
    }

    const getSprintsForDay = (day: number) => {
        const date = new Date(year, month, day)
        return sprints.filter(s => {
            try {
                const start = new Date(s.start_date)
                const end = new Date(s.end_date)
                return dateInRange(new Date(date), start, end)
            } catch { return false }
        })
    }

    const selectedTasks = selectedDay ? tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date), selectedDay)) : []
    const selectedSprints = selectedDay ? sprints.filter(s => {
        try {
            return dateInRange(new Date(selectedDay), new Date(s.start_date), new Date(s.end_date))
        } catch { return false }
    }) : []

    const upcomingTasks = tasks
        .filter(t => t.due_date && new Date(t.due_date) >= today)
        .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime())
        .slice(0, 10)

    const overdueTasks = tasks.filter(t => t.due_date && new Date(t.due_date) < today)

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 size={24} className="animate-spin text-blue-500" />
            </div>
        )
    }

    const cells: (number | null)[] = [
        ...Array(startOffset).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ]
    while (cells.length % 7 !== 0) cells.push(null)

    return (
        <div className="space-y-6 max-w-5xl">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Calendar size={22} className="text-blue-500" /> Takvim
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Görev son tarihleri ve sprint takvimi
                    </p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                    {overdueTasks.length > 0 && (
                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 text-red-600 dark:text-red-400 rounded-lg font-medium">
                            <AlertTriangle size={13} /> {overdueTasks.length} gecikmiş
                        </span>
                    )}
                </div>
            </div>

            <div className="flex gap-5">
                {/* Calendar grid */}
                <div className="flex-1 bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    {/* Month nav */}
                    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-700">
                        <button onClick={prevMonth} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                            <ChevronLeft size={16} />
                        </button>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {MONTHS[month]} {year}
                        </h2>
                        <button onClick={nextMonth} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                            <ChevronRight size={16} />
                        </button>
                    </div>

                    {/* Day headers */}
                    <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-700">
                        {WEEKDAYS.map(d => (
                            <div key={d} className="py-2 text-center text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                                {d}
                            </div>
                        ))}
                    </div>

                    {/* Days */}
                    <div className="grid grid-cols-7">
                        {cells.map((day, idx) => {
                            if (!day) return <div key={`empty-${idx}`} className="min-h-[80px] border-b border-r border-slate-50 dark:border-slate-700/50" />

                            const dayTasks = getTasksForDay(day)
                            const daySprints = getSprintsForDay(day)
                            const isToday = isSameDay(new Date(year, month, day), today)
                            const isSelected = selectedDay && isSameDay(new Date(year, month, day), selectedDay)
                            const hasItems = dayTasks.length > 0 || daySprints.length > 0

                            return (
                                <div
                                    key={day}
                                    onClick={() => setSelectedDay(isSelected ? null : new Date(year, month, day))}
                                    className={`min-h-[80px] border-b border-r border-slate-50 dark:border-slate-700/50 p-1.5 cursor-pointer transition-colors ${
                                        isSelected
                                            ? 'bg-blue-50 dark:bg-blue-900/20'
                                            : hasItems
                                            ? 'hover:bg-slate-50 dark:hover:bg-slate-700/30'
                                            : 'hover:bg-slate-50/50 dark:hover:bg-slate-700/10'
                                    }`}
                                >
                                    <div className={`w-6 h-6 flex items-center justify-center rounded-full text-[12px] font-semibold mb-1 ${
                                        isToday
                                            ? 'bg-violet-600 text-white'
                                            : isSelected
                                            ? 'bg-violet-100 text-violet-700'
                                            : 'text-slate-700 dark:text-slate-300'
                                    }`}>
                                        {day}
                                    </div>

                                    {/* Sprint bar */}
                                    {daySprints.slice(0, 1).map(s => (
                                        <div key={s.id} className="text-[9px] font-medium px-1 py-0.5 bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 rounded truncate mb-0.5">
                                            {s.name}
                                        </div>
                                    ))}

                                    {/* Task dots */}
                                    {dayTasks.slice(0, 3).map(t => (
                                        <div key={t.id} className={`text-[9px] font-medium px-1 py-0.5 rounded truncate mb-0.5 border ${PRIORITY_COLOR[t.priority] || PRIORITY_COLOR.medium}`}>
                                            {t.title}
                                        </div>
                                    ))}
                                    {dayTasks.length > 3 && (
                                        <div className="text-[9px] text-slate-400 px-1">+{dayTasks.length - 3} daha</div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Right panel */}
                <div className="w-64 space-y-4">
                    {/* Selected day details */}
                    {selectedDay && (selectedTasks.length > 0 || selectedSprints.length > 0) && (
                        <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                            <h3 className="text-[12px] font-bold text-slate-700 dark:text-slate-300 mb-3">
                                {selectedDay.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}
                            </h3>
                            {selectedSprints.map(s => (
                                <div key={s.id} className="flex items-center gap-2 mb-2 p-2 bg-violet-50 dark:bg-violet-900/20 rounded-lg border border-violet-200 dark:border-violet-700">
                                    <GitBranch size={12} className="text-violet-600 dark:text-violet-400 shrink-0" />
                                    <span className="text-[11px] font-medium text-violet-700 dark:text-violet-400 truncate">{s.name}</span>
                                </div>
                            ))}
                            {selectedTasks.map(t => (
                                <div key={t.id} className={`flex items-center gap-2 mb-1.5 p-2 rounded-lg border text-[11px] font-medium ${PRIORITY_COLOR[t.priority] || PRIORITY_COLOR.medium}`}>
                                    <CheckSquare size={11} className="shrink-0" />
                                    <span className="truncate">{t.title}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Upcoming tasks */}
                    <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                        <h3 className="text-[12px] font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5">
                            <Clock size={12} /> Yaklaşan Son Tarihler
                        </h3>
                        {upcomingTasks.length === 0 ? (
                            <p className="text-[11px] text-slate-400">Son tarihi olan görev yok</p>
                        ) : (
                            <div className="space-y-2">
                                {upcomingTasks.map(t => (
                                    <div key={t.id} className="flex items-start gap-2">
                                        <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                                            t.priority === 'urgent' ? 'bg-red-500' :
                                            t.priority === 'high' ? 'bg-orange-500' :
                                            t.priority === 'medium' ? 'bg-amber-500' : 'bg-blue-500'
                                        }`} />
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">{t.title}</p>
                                            <p className="text-[10px] text-slate-400">
                                                {new Date(t.due_date!).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Legend */}
                    <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                        <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Renk Skalası</h3>
                        <div className="space-y-1.5">
                            {[
                                { label: 'Acil', cls: PRIORITY_COLOR.urgent },
                                { label: 'Yüksek', cls: PRIORITY_COLOR.high },
                                { label: 'Orta', cls: PRIORITY_COLOR.medium },
                                { label: 'Düşük', cls: PRIORITY_COLOR.low },
                            ].map(item => (
                                <div key={item.label} className={`text-[10px] font-semibold px-2 py-1 rounded-lg border ${item.cls}`}>
                                    {item.label}
                                </div>
                            ))}
                            <div className="text-[10px] font-medium px-2 py-1 rounded-lg bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-700">
                                Sprint
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
