'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
    Calendar, ChevronLeft, ChevronRight, AlertTriangle,
    CheckSquare, GitBranch, Clock, Loader2,
} from 'lucide-react'
import { tasksApi, sprintsApi } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'

interface CalTask {
    id: string
    title: string
    priority: string
    due_date: string | null
}

interface CalSprint {
    id: string
    name: string
    start_date: string
    end_date: string
    status: string
}

const PRIORITY_DOT: Record<string, string> = {
    urgent: 'bg-red-500',
    high:   'bg-orange-500',
    medium: 'bg-amber-500',
    low:    'bg-blue-500',
}

const PRIORITY_PILL: Record<string, string> = {
    urgent: 'bg-red-50 text-red-700 border-red-200',
    high:   'bg-orange-50 text-orange-700 border-orange-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    low:    'bg-blue-50 text-blue-700 border-blue-200',
}

const WEEKDAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']
const MONTHS   = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık']

function isSameDay(a: Date, b: Date) {
    return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
}

function dateInRange(date: Date, start: Date, end: Date) {
    const d = date.getTime()
    return d >= new Date(start).setHours(0,0,0,0) && d <= new Date(end).setHours(23,59,59,999)
}

function fmt(date: Date) {
    return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

export default function CalendarWidget() {
    const router = useRouter()
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id || ''

    const today = new Date()
    const [open, setOpen]       = useState(false)
    const [visible, setVisible] = useState(false)
    const [loading, setLoading] = useState(false)
    const [tasks, setTasks]     = useState<CalTask[]>([])
    const [sprints, setSprints] = useState<CalSprint[]>([])
    const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
    const [selectedDay, setSelectedDay] = useState<Date | null>(null)

    const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const ref = useRef<HTMLDivElement>(null)

    const loadData = useCallback(async () => {
        if (!teamId) return
        setLoading(true)
        try {
            const [taskRes, sprintRes] = await Promise.allSettled([
                tasksApi.list(teamId, { limit: 200 }),
                sprintsApi.list(teamId),
            ])
            const rawTasks   = taskRes.status   === 'fulfilled' && Array.isArray(taskRes.value) ? taskRes.value : []
            const rawSprints = sprintRes.status === 'fulfilled' ? (Array.isArray(sprintRes.value) ? sprintRes.value : []) : []
            const calendarTasks: CalTask[] = (rawTasks as any[])
                .filter((t) => t?.due_date)
                .map((t) => ({
                    id: String(t.id),
                    title: String(t.title ?? ''),
                    priority: String(t.priority ?? 'medium'),
                    due_date: String(t.due_date),
                }))
            setTasks(calendarTasks)
            setSprints(rawSprints)
        } finally {
            setLoading(false)
        }
    }, [teamId])

    // Derived calendar state
    const year        = currentDate.getFullYear()
    const month       = currentDate.getMonth()
    const firstDay    = new Date(year, month, 1)
    const startOffset = (firstDay.getDay() + 6) % 7   // Monday-first
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: (number | null)[] = [
        ...Array(startOffset).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ]
    while (cells.length % 7 !== 0) cells.push(null)

    const getTasksForDay = (day: number) => {
        const d = new Date(year, month, day)
        return tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date), d))
    }

    const getSprintsForDay = (day: number) => {
        const d = new Date(year, month, day)
        return sprints.filter(s => {
            try { return dateInRange(d, new Date(s.start_date), new Date(s.end_date)) }
            catch { return false }
        })
    }

    const todayTasks    = tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date), today))
    const todaySprints  = sprints.filter(s => {
        try { return dateInRange(today, new Date(s.start_date), new Date(s.end_date)) }
        catch { return false }
    })
    const overdueTasks  = tasks.filter(t => t.due_date && new Date(t.due_date) < today)
    const upcomingTasks = tasks
        .filter(t => {
            if (!t.due_date) return false
            const d = new Date(t.due_date)
            const diffDays = (d.getTime() - today.setHours(0,0,0,0)) / 86400000
            return diffDays > 0 && diffDays <= 4
        })
        .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime())
        .slice(0, 5)

    // Badge: overdue görev varsa kırmızı, yoksa bugün görev sayısı
    const badgeCount = overdueTasks.length > 0 ? overdueTasks.length : todayTasks.length
    const badgeRed   = overdueTasks.length > 0

    // Selected day data
    const selTasks   = selectedDay ? tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date), selectedDay)) : []
    const selSprints = selectedDay ? sprints.filter(s => {
        try { return dateInRange(selectedDay, new Date(s.start_date), new Date(s.end_date)) }
        catch { return false }
    }) : []

    const handleEnter = () => {
        if (leaveTimer.current) clearTimeout(leaveTimer.current)
        if (!open) {
            setOpen(true)
            loadData()
            requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)))
        }
    }

    const handleLeave = () => {
        leaveTimer.current = setTimeout(() => {
            setVisible(false)
            setTimeout(() => setOpen(false), 220)
        }, 120)
    }

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1))
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1))
    const goToToday = () => setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1))

    const goToFull = () => {
        setOpen(false)
        setVisible(false)
        if (activeWorkspace?.id) {
            router.push(`/w/${activeWorkspace.id}/calendar`)
        }
    }

    return (
        <div
            ref={ref}
            className="relative"
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
        >
            {/* Calendar icon button */}
            <button
                onClick={goToFull}
                className={`relative p-2 rounded-xl transition-all duration-200 ${
                    open
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 scale-95'
                        : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
                aria-label="Takvim"
            >
                <Calendar size={18} strokeWidth={1.8} />
                {badgeCount > 0 && (
                    <span className={`absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 ${badgeRed ? 'bg-red-500' : 'bg-blue-500'} text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none shadow-sm animate-in zoom-in duration-300`}>
                        {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                )}
            </button>

            {/* Floating panel */}
            {open && (
                <div
                    style={{
                        opacity: visible ? 1 : 0,
                        transform: visible ? 'translateY(0) scale(1)' : 'translateY(-8px) scale(0.96)',
                        transition: 'opacity 0.28s cubic-bezier(0.16,1,0.3,1), transform 0.28s cubic-bezier(0.16,1,0.3,1)',
                        background: 'rgba(255,255,255,0.88)',
                        backdropFilter: 'blur(24px) saturate(1.8)',
                        WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
                        border: '1px solid rgba(255,255,255,0.6)',
                        boxShadow: '0 4px 32px rgba(0,0,0,0.09), 0 1px 6px rgba(0,0,0,0.05)',
                    }}
                    className="absolute right-0 top-full mt-3 w-[400px] rounded-2xl z-50 overflow-hidden"
                >
                    {/* Arrow */}
                    <div
                        style={{
                            background: 'rgba(255,255,255,0.88)',
                            backdropFilter: 'blur(24px)',
                            WebkitBackdropFilter: 'blur(24px)',
                            border: '1px solid rgba(255,255,255,0.6)',
                        }}
                        className="absolute -top-[5px] right-[14px] w-[10px] h-[10px] rotate-45 z-10 border-r-0 border-b-0"
                    />

                    {loading ? (
                        <div className="flex items-center justify-center py-16">
                            <Loader2 size={20} className="animate-spin text-blue-400" />
                        </div>
                    ) : (
                        <>
                            {/* Overdue warning */}
                            {overdueTasks.length > 0 && (
                                <div className="flex items-center gap-2 px-4 py-2.5 bg-red-50 border-b border-red-100">
                                    <AlertTriangle size={13} className="text-red-500 shrink-0" />
                                    <span className="text-[11.5px] font-semibold text-red-700">
                                        {overdueTasks.length} gecikmiş görev var
                                    </span>
                                </div>
                            )}

                            {/* Month nav */}
                            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100/80">
                                <button
                                    onClick={prevMonth}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                                >
                                    <ChevronLeft size={14} />
                                </button>
                                <span className="text-[13px] font-bold text-slate-800 tracking-tight">
                                    {MONTHS[month]} {year}
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={goToToday}
                                        className="text-[10px] font-semibold text-blue-600 hover:bg-blue-50 px-2 py-0.5 rounded-md transition-colors"
                                    >
                                        Bugün
                                    </button>
                                    <button
                                        onClick={nextMonth}
                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            </div>

                            {/* Calendar grid */}
                            <div className="px-3 pt-2 pb-1">
                                {/* Weekday headers */}
                                <div className="grid grid-cols-7 mb-1">
                                    {WEEKDAYS.map(d => (
                                        <div key={d} className="text-center text-[10px] font-semibold text-slate-400 uppercase py-1">
                                            {d}
                                        </div>
                                    ))}
                                </div>

                                {/* Day cells */}
                                <div className="grid grid-cols-7 gap-y-0.5">
                                    {cells.map((day, idx) => {
                                        if (!day) return <div key={`e-${idx}`} className="h-9" />

                                        const dayTasks   = getTasksForDay(day)
                                        const daySprints = getSprintsForDay(day)
                                        const thisDate   = new Date(year, month, day)
                                        const isToday    = isSameDay(thisDate, today)
                                        const isSel      = selectedDay ? isSameDay(thisDate, selectedDay) : false
                                        const hasTask    = dayTasks.length > 0
                                        const hasSprint  = daySprints.length > 0

                                        return (
                                            <button
                                                key={day}
                                                onClick={() => setSelectedDay(isSel ? null : thisDate)}
                                                className={`h-9 w-full flex flex-col items-center justify-start pt-1 rounded-lg transition-colors relative group ${
                                                    isSel
                                                        ? 'bg-blue-100'
                                                        : isToday
                                                        ? 'bg-violet-600 hover:bg-violet-700'
                                                        : 'hover:bg-slate-100'
                                                }`}
                                            >
                                                <span className={`text-[12px] font-semibold leading-none ${
                                                    isToday ? 'text-white'
                                                    : isSel ? 'text-blue-700'
                                                    : 'text-slate-700'
                                                }`}>
                                                    {day}
                                                </span>

                                                {/* Indicators */}
                                                <div className="flex items-center gap-[2px] mt-0.5">
                                                    {hasSprint && (
                                                        <span className={`w-1 h-1 rounded-full ${isToday ? 'bg-violet-200' : 'bg-violet-400'}`} />
                                                    )}
                                                    {hasTask && (
                                                        <span className={`w-1 h-1 rounded-full ${
                                                            isToday ? 'bg-blue-200'
                                                            : dayTasks[0].priority === 'urgent' ? 'bg-red-500'
                                                            : dayTasks[0].priority === 'high'   ? 'bg-orange-500'
                                                            : dayTasks[0].priority === 'medium' ? 'bg-amber-500'
                                                            : 'bg-blue-400'
                                                        }`} />
                                                    )}
                                                    {dayTasks.length > 1 && (
                                                        <span className={`w-1 h-1 rounded-full ${isToday ? 'bg-blue-200' : 'bg-slate-300'}`} />
                                                    )}
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>

                            {/* Selected day panel */}
                            {selectedDay && (selTasks.length > 0 || selSprints.length > 0) && (
                                <div className="mx-3 mb-2 p-3 rounded-xl bg-slate-50/80 border border-slate-200/80">
                                    <p className="text-[11px] font-bold text-slate-600 mb-2">
                                        {selectedDay.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}
                                    </p>
                                    {selSprints.map(s => (
                                        <div key={s.id} className="flex items-center gap-1.5 mb-1.5">
                                            <GitBranch size={11} className="text-violet-500 shrink-0" />
                                            <span className="text-[11px] font-medium text-violet-700 truncate">{s.name}</span>
                                        </div>
                                    ))}
                                    {selTasks.slice(0, 4).map(t => (
                                        <div key={t.id} className={`flex items-center gap-1.5 mb-1 px-2 py-1 rounded-lg border text-[10.5px] font-medium ${PRIORITY_PILL[t.priority] || PRIORITY_PILL.medium}`}>
                                            <CheckSquare size={10} className="shrink-0" />
                                            <span className="truncate">{t.title}</span>
                                        </div>
                                    ))}
                                    {selTasks.length > 4 && (
                                        <p className="text-[10px] text-slate-400 mt-1 pl-1">+{selTasks.length - 4} daha</p>
                                    )}
                                </div>
                            )}

                            {/* Today section */}
                            {(todayTasks.length > 0 || todaySprints.length > 0) && (
                                <div className="mx-3 mb-2">
                                    <div className="h-px bg-slate-100/80 mb-2" />
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 px-1">
                                        Bugün
                                    </p>
                                    {todaySprints.map(s => (
                                        <div key={s.id} className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg mb-1 bg-violet-50 border border-violet-200/60">
                                            <GitBranch size={11} className="text-violet-500 shrink-0" />
                                            <span className="text-[11px] font-medium text-violet-700 truncate">{s.name}</span>
                                        </div>
                                    ))}
                                    {todayTasks.slice(0, 3).map(t => (
                                        <div key={t.id} className={`flex items-center gap-1.5 mb-1 px-2 py-1.5 rounded-lg border text-[10.5px] font-medium ${PRIORITY_PILL[t.priority] || PRIORITY_PILL.medium}`}>
                                            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_DOT[t.priority] || PRIORITY_DOT.medium}`} />
                                            <span className="truncate">{t.title}</span>
                                        </div>
                                    ))}
                                    {todayTasks.length > 3 && (
                                        <p className="text-[10px] text-slate-400 px-2">+{todayTasks.length - 3} görev daha</p>
                                    )}
                                </div>
                            )}

                            {/* Upcoming section */}
                            {upcomingTasks.length > 0 && (
                                <div className="mx-3 mb-2">
                                    <div className="h-px bg-slate-100/80 mb-2" />
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 px-1 flex items-center gap-1">
                                        <Clock size={10} /> Yaklaşan
                                    </p>
                                    {upcomingTasks.map(t => (
                                        <div key={t.id} className="flex items-center gap-2 px-1 py-1">
                                            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_DOT[t.priority] || PRIORITY_DOT.medium}`} />
                                            <span className="text-[11px] text-slate-600 truncate flex-1">{t.title}</span>
                                            <span className="text-[10px] text-slate-400 shrink-0">{fmt(new Date(t.due_date!))}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Empty state */}
                            {todayTasks.length === 0 && todaySprints.length === 0 && upcomingTasks.length === 0 && !selectedDay && (
                                <div className="flex flex-col items-center justify-center py-6 gap-1.5 text-slate-300">
                                    <Calendar size={20} strokeWidth={1.5} />
                                    <p className="text-[11px]">Yaklaşan görev yok</p>
                                </div>
                            )}

                            {/* Footer */}
                            <div className="p-2 pt-1 border-t border-slate-100/80 mt-1">
                                <button
                                    onClick={goToFull}
                                    className="w-full py-2 text-[11.5px] font-semibold text-slate-500 hover:text-blue-600 rounded-xl transition-all duration-150"
                                    style={{ background: 'transparent' }}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.04)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                                >
                                    Tam Takvimi Aç →
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    )
}
