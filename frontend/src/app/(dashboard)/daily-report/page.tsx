'use client'

import { useState, useEffect } from 'react'
import {
    Send, Loader2, CheckCircle2, AlertTriangle, RefreshCw,
    ChevronDown, ChevronUp, Clock, Star, FileText, Sparkles,
} from 'lucide-react'
import { dailyReportsApi, tasksApi, Task } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'

interface TaskItem {
    id: string
    description: string
    selected: boolean
}

interface AIFeedback {
    score: number
    feedback: { message: string; suggestions: string[] }
    missing_details: { items: string[] }
}

interface ReportEntry {
    id: string
    report_date: string
    summary: string
    ai_score: number | null
    submitted_at: string
}

export default function DailyReportPage() {
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id || ''

    // Form state
    const [summary, setSummary] = useState('')
    const [taskItems, setTaskItems] = useState<TaskItem[]>([])
    const [loadingTasks, setLoadingTasks] = useState(true)

    // Submission state
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [submitError, setSubmitError] = useState('')

    // AI feedback
    const [aiFeedback, setAiFeedback] = useState<AIFeedback | null>(null)
    const [currentReportId, setCurrentReportId] = useState<string | null>(null)
    const [revalidating, setRevalidating] = useState(false)

    // Past reports
    const [pastReports, setPastReports] = useState<ReportEntry[]>([])
    const [showPast, setShowPast] = useState(false)

    // Load tasks for selection
    useEffect(() => {
        loadTasks()
        loadPastReports()
    }, [])

    const loadTasks = async () => {
        setLoadingTasks(true)
        try {
            const data = await tasksApi.list(teamId, { column_id: 'completed', limit: 20 })
            const items = ((data as { tasks?: Task[] }).tasks || (data as Task[]) || []).map((t: Task) => ({
                id: t.id,
                description: t.title || t.description || t.id,
                selected: false,
            }))
            setTaskItems(items)
        } catch {
            // If tasks API fails, allow manual entry only
            setTaskItems([])
        } finally {
            setLoadingTasks(false)
        }
    }

    const loadPastReports = async () => {
        try {
            const data = await dailyReportsApi.list()
            setPastReports(Array.isArray(data) ? data.slice(0, 7) : [])
        } catch {
            setPastReports([])
        }
    }

    const toggleTask = (id: string) => {
        setTaskItems(prev =>
            prev.map(t => (t.id === id ? { ...t, selected: !t.selected } : t))
        )
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setSubmitError('')

        if (!summary.trim()) {
            setSubmitError('Lütfen rapor özetini yazın')
            return
        }

        setSubmitting(true)
        try {
            const selectedTasks = taskItems
                .filter(t => t.selected)
                .map(t => ({ id: t.id, description: t.description }))

            const today = new Date().toISOString().split('T')[0]

            const result = await dailyReportsApi.submit({
                report_date: today,
                team_id: teamId,
                summary: summary.trim(),
                tasks_completed: { items: selectedTasks },
            })

            setSubmitted(true)
            setCurrentReportId(result.id)
            setAiFeedback({
                score: result.ai_score,
                feedback: result.ai_feedback,
                missing_details: result.missing_details,
            })
            loadPastReports()
        } catch (err: any) {
            const detail = err?.response?.data?.detail
            setSubmitError(typeof detail === 'string' ? detail : 'Rapor gönderilemedi. Lütfen tekrar deneyin.')
        } finally {
            setSubmitting(false)
        }
    }

    const handleRevalidate = async () => {
        if (!currentReportId) return
        setRevalidating(true)
        try {
            const result = await dailyReportsApi.validate(currentReportId)
            setAiFeedback({
                score: result.ai_score,
                feedback: result.ai_feedback,
                missing_details: result.missing_details,
            })
        } catch {
            // silently fail
        } finally {
            setRevalidating(false)
        }
    }

    const resetForm = () => {
        setSummary('')
        setTaskItems(prev => prev.map(t => ({ ...t, selected: false })))
        setSubmitted(false)
        setAiFeedback(null)
        setCurrentReportId(null)
        setSubmitError('')
    }

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-emerald-400'
        if (score >= 60) return 'text-blue-400'
        if (score >= 40) return 'text-yellow-400'
        return 'text-red-400'
    }

    const getScoreBg = (score: number) => {
        if (score >= 80) return 'from-emerald-500/20 to-emerald-500/5'
        if (score >= 60) return 'from-blue-500/20 to-blue-500/5'
        if (score >= 40) return 'from-yellow-500/20 to-yellow-500/5'
        return 'from-red-500/20 to-red-500/5'
    }

    return (
        <div className="max-w-3xl space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                    <FileText size={22} /> Günlük Rapor
                </h1>
                <p className="text-zinc-400 text-sm mt-0.5">
                    Bugün neler yaptığınızı özetleyin, AI değerlendirmenizi alsın
                </p>
            </div>

            {/* Report Form */}
            <div className="bg-secondary/50 rounded-2xl border border-border p-6">
                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Summary */}
                    <div>
                        <label className="text-xs font-medium text-zinc-400 mb-1.5 block">
                            Bugün ne yaptınız?
                        </label>
                        <textarea
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            disabled={submitted}
                            className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[120px] resize-y"
                            placeholder="Bugün tamamladığınız görevleri ve çalışmalarınızı detaylı olarak yazın...&#10;&#10;Örnek: Sprint toplantısına katıldım, kullanıcı giriş modülünü tamamladım, kod incelemesi yaptım..."
                        />
                        {summary.trim() && (
                            <p className="text-xs text-zinc-500 mt-1">
                                {summary.trim().split(/\s+/).length} kelime
                            </p>
                        )}
                    </div>

                    {/* Task Selection */}
                    <div>
                        <label className="text-xs font-medium text-zinc-400 mb-1.5 block">
                            Tamamlanan Görevler
                        </label>
                        {loadingTasks ? (
                            <div className="flex items-center gap-2 text-zinc-500 text-sm py-3">
                                <Loader2 size={14} className="animate-spin" />
                                Görevler yükleniyor...
                            </div>
                        ) : taskItems.length === 0 ? (
                            <p className="text-zinc-500 text-sm py-2">
                                Tamamlanmış görev bulunamadı. Rapor özetinizde detaylı açıklama yapmanız yeterli.
                            </p>
                        ) : (
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {taskItems.map((task) => (
                                    <label
                                        key={task.id}
                                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-all text-sm ${
                                            task.selected
                                                ? 'bg-violet-500/15 border border-violet-500/30 text-white'
                                                : 'bg-white/5 border border-white/10 text-zinc-400 hover:bg-white/8 hover:text-zinc-300'
                                        } ${submitted ? 'pointer-events-none opacity-60' : ''}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={task.selected}
                                            onChange={() => toggleTask(task.id)}
                                            disabled={submitted}
                                            className="w-3.5 h-3.5 rounded border-white/20 bg-white/5 text-blue-500 focus:ring-blue-500/30"
                                        />
                                        <span className="truncate">{task.description}</span>
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Error */}
                    {submitError && (
                        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                            <AlertTriangle size={14} />
                            {submitError}
                        </div>
                    )}

                    {/* Submit */}
                    {!submitted ? (
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-500 disabled:opacity-60 transition-all"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" />
                                    Gönderiliyor...
                                </>
                            ) : (
                                <>
                                    <Send size={14} />
                                    Raporu Gönder
                                </>
                            )}
                        </button>
                    ) : (
                        <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1.5 text-emerald-400 text-sm font-medium">
                                <CheckCircle2 size={14} />
                                Rapor gönderildi
                            </span>
                            <button
                                type="button"
                                onClick={resetForm}
                                className="text-xs text-zinc-500 hover:text-zinc-300 underline underline-offset-2 transition-colors"
                            >
                                Yeni rapor yaz
                            </button>
                        </div>
                    )}
                </form>
            </div>

            {/* AI Feedback Panel */}
            {aiFeedback && (
                <div className={`bg-gradient-to-br ${getScoreBg(aiFeedback.score)} rounded-2xl border border-white/10 p-6 space-y-4`}>
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-white flex items-center gap-2">
                            <Sparkles size={16} className="text-yellow-400" />
                            AI Değerlendirmesi
                        </h3>
                        <button
                            onClick={handleRevalidate}
                            disabled={revalidating}
                            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
                        >
                            <RefreshCw size={12} className={revalidating ? 'animate-spin' : ''} />
                            Tekrar Değerlendir
                        </button>
                    </div>

                    {/* Score */}
                    <div className="flex items-center gap-4">
                        <div className={`text-4xl font-bold ${getScoreColor(aiFeedback.score)}`}>
                            {aiFeedback.score}
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <Star size={12} className="text-zinc-500" />
                                <span className="text-xs text-zinc-500">Puan</span>
                            </div>
                            <div className="w-full bg-white/10 rounded-full h-2">
                                <div
                                    className={`h-2 rounded-full transition-all duration-700 ${
                                        aiFeedback.score >= 80
                                            ? 'bg-emerald-500'
                                            : aiFeedback.score >= 60
                                            ? 'bg-blue-500'
                                            : aiFeedback.score >= 40
                                            ? 'bg-yellow-500'
                                            : 'bg-red-500'
                                    }`}
                                    style={{ width: `${aiFeedback.score}%` }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Feedback message */}
                    <p className="text-sm text-zinc-300">{aiFeedback.feedback.message}</p>

                    {/* Suggestions */}
                    {aiFeedback.feedback.suggestions.length > 0 && (
                        <div>
                            <h4 className="text-xs font-medium text-zinc-400 mb-1.5">💡 Öneriler</h4>
                            <ul className="space-y-1">
                                {aiFeedback.feedback.suggestions.map((s, i) => (
                                    <li
                                        key={i}
                                        className="text-sm text-zinc-400 flex items-start gap-2"
                                    >
                                        <span className="text-blue-400 mt-0.5">•</span>
                                        {s}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Missing details */}
                    {aiFeedback.missing_details.items.length > 0 && (
                        <div>
                            <h4 className="text-xs font-medium text-zinc-400 mb-1.5">⚠️ Eksik Bilgiler</h4>
                            <ul className="space-y-1">
                                {aiFeedback.missing_details.items.map((m, i) => (
                                    <li
                                        key={i}
                                        className="text-sm text-yellow-300/80 flex items-start gap-2"
                                    >
                                        <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                                        {m}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {/* No feedback yet placeholder */}
            {!aiFeedback && !submitted && (
                <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 p-6 rounded-2xl border border-yellow-500/20">
                    <h3 className="font-semibold mb-2 text-white flex items-center gap-2">
                        <Sparkles size={16} className="text-yellow-400" />
                        AI Değerlendirmesi
                    </h3>
                    <p className="text-zinc-400 text-sm">
                        Raporunuzu gönderdikten sonra AI değerlendirmesi burada görünecek.
                    </p>
                </div>
            )}

            {/* Past Reports */}
            {pastReports.length > 0 && (
                <div className="bg-secondary/50 rounded-2xl border border-border">
                    <button
                        onClick={() => setShowPast(!showPast)}
                        className="w-full flex items-center justify-between px-6 py-4 text-sm font-medium text-zinc-300 hover:text-white transition-colors"
                    >
                        <span className="flex items-center gap-2">
                            <Clock size={14} />
                            Geçmiş Raporlar ({pastReports.length})
                        </span>
                        {showPast ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {showPast && (
                        <div className="px-6 pb-4 space-y-2 border-t border-border pt-3">
                            {pastReports.map((r) => (
                                <div
                                    key={r.id}
                                    className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm text-white truncate">
                                            {r.summary
                                                ? r.summary.length > 60
                                                    ? r.summary.substring(0, 60) + '...'
                                                    : r.summary
                                                : '(Özet yok)'}
                                        </p>
                                        <p className="text-xs text-zinc-500 mt-0.5">{r.report_date}</p>
                                    </div>
                                    {r.ai_score !== null && (
                                        <span
                                            className={`text-sm font-bold shrink-0 ml-3 ${getScoreColor(
                                                r.ai_score
                                            )}`}
                                        >
                                            {r.ai_score}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
