'use client'

import { useEffect, useRef, useState } from 'react'
import { moodApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import {
    Smile, Heart, Zap, Brain, TrendingUp, Users,
    AlertTriangle, CheckCircle, Activity,
} from 'lucide-react'

interface MoodEntry {
    id: number
    user_id: string
    score: number
    note: string
    energy_level: number
    stress_level: number
    date: string
}

interface TrendPoint {
    date: string
    avg_score: number
    avg_energy: number
    avg_stress: number
    responses: number
}

interface HealthIntegration {
    wellbeing_score: number
    energy_score: number
    stress_score: number
    status: string
    alert: { type: string; message: string } | null
    sample_size?: number
}

interface MoodHistoryStats {
    avg_score?: number
    avg_energy?: number
    avg_stress?: number
    streak?: number
}

const MOOD_OPTIONS = [
    { score: 1, emoji: '😫', label: 'Çok Kötü', color: '#ef4444', bg: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800' },
    { score: 2, emoji: '😟', label: 'Kötü', color: '#f97316', bg: 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800' },
    { score: 3, emoji: '😐', label: 'Normal', color: '#eab308', bg: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800' },
    { score: 4, emoji: '😊', label: 'İyi', color: '#22c55e', bg: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' },
    { score: 5, emoji: '🤩', label: 'Çok İyi', color: '#10b981', bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' },
]

export default function MoodPage() {
    const { user } = useAuthStore()
    const [todayMood, setTodayMood] = useState<{ submitted: boolean; entry: MoodEntry | null }>({ submitted: false, entry: null })
    const [history, setHistory] = useState<{ entries: MoodEntry[]; stats: MoodHistoryStats }>({ entries: [], stats: {} })
    const [trend, setTrend] = useState<{ trend: TrendPoint[]; team_wellbeing_score: number; total_responses: number }>({
        trend: [], team_wellbeing_score: 50, total_responses: 0
    })
    const [health, setHealth] = useState<HealthIntegration | null>(null)
    const [loading, setLoading] = useState(true)
    const [selectedScore, setSelectedScore] = useState(0)
    const [note, setNote] = useState('')
    const [energyLevel, setEnergyLevel] = useState(3)
    const [stressLevel, setStressLevel] = useState(3)
    const [submitting, setSubmitting] = useState(false)
    const [activeTab, setActiveTab] = useState<'checkin' | 'trend' | 'health'>('checkin')

    const userId = user?.id || 'current'
    const loadCancelledRef = useRef(false)

    useEffect(() => {
        loadCancelledRef.current = false
        loadData()
        return () => { loadCancelledRef.current = true }
    }, [userId])

    const loadData = async () => {
        setLoading(true)
        try {
            const [todayData, historyData, trendData, healthData] = await Promise.all([
                moodApi.getToday(userId),
                moodApi.getUserHistory(userId, 30),
                moodApi.teamTrend(14),
                moodApi.healthIntegration(),
            ])
            if (loadCancelledRef.current) return
            setTodayMood(todayData)
            setHistory(historyData)
            setTrend(trendData)
            setHealth(healthData)

            if (todayData.entry) {
                setSelectedScore(todayData.entry.score)
                setNote(todayData.entry.note || '')
                setEnergyLevel(todayData.entry.energy_level || 3)
                setStressLevel(todayData.entry.stress_level || 3)
            }
        } catch (err) {
            if (loadCancelledRef.current) return
            if (process.env.NODE_ENV !== 'production') {
                console.error('[Mood] Failed to load data:', err)
            }
        } finally {
            if (!loadCancelledRef.current) setLoading(false)
        }
    }

    const handleSubmit = async () => {
        if (selectedScore === 0) return
        setSubmitting(true)
        try {
            await moodApi.submit({
                user_id: userId,
                score: selectedScore,
                note: note || undefined,
                energy_level: energyLevel,
                stress_level: stressLevel,
            })
            loadData()
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata oluştu')
        } finally {
            setSubmitting(false)
        }
    }

    const getScoreColor = (score: number) => {
        if (score >= 4) return 'text-green-600 dark:text-green-400'
        if (score >= 3) return 'text-amber-600 dark:text-amber-400'
        return 'text-red-600 dark:text-red-400'
    }

    const getHealthColor = (score: number) => {
        if (score >= 70) return 'bg-green-500'
        if (score >= 50) return 'bg-amber-500'
        return 'bg-red-500'
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Smile className="text-amber-500" size={28} />
                    Mood Tracker
                </h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Bugün nasıl hissediyorsunuz? (10 saniye yeter!)</p>
            </div>

            {/* Health Alert */}
            {health?.alert && (
                <div className={`p-4 rounded-xl flex items-center gap-3 ${
                    health.alert.type === 'critical'
                        ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
                        : health.alert.type === 'stress'
                            ? 'bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                            : 'bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                }`}>
                    <AlertTriangle size={20} />
                    <span className="text-sm font-medium">{health.alert.message}</span>
                </div>
            )}

            {/* Tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
                {[
                    { key: 'checkin' as const, label: 'Check-in' },
                    { key: 'trend' as const, label: 'Takım Trendi' },
                    { key: 'health' as const, label: 'Sağlık Entegrasyonu' },
                ].map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                            activeTab === tab.key
                                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Check-in Tab */}
            {activeTab === 'checkin' && (
                <div className="space-y-6">
                    {/* Quick Mood Select */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-8">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white text-center mb-6">
                            {todayMood.submitted ? 'Bugünkü Mood (güncelle)' : 'Bugün nasıl hissediyorsun?'}
                        </h2>
                        <div className="flex justify-center gap-4 mb-6">
                            {MOOD_OPTIONS.map(opt => (
                                <button
                                    key={opt.score}
                                    onClick={() => setSelectedScore(opt.score)}
                                    className={`p-4 rounded-2xl border-2 transition-all ${
                                        selectedScore === opt.score
                                            ? `${opt.bg} scale-110 shadow-lg`
                                            : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:scale-105'
                                    }`}
                                >
                                    <span className="text-4xl block">{opt.emoji}</span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">{opt.label}</span>
                                </button>
                            ))}
                        </div>

                        {/* Energy & Stress sliders */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            <div>
                                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                    <Zap size={16} className="text-amber-500" />
                                    Enerji Seviyesi: {energyLevel}/5
                                </label>
                                <input
                                    type="range" min={1} max={5} value={energyLevel}
                                    onChange={e => setEnergyLevel(parseInt(e.target.value))}
                                    className="w-full accent-amber-500"
                                />
                                <div className="flex justify-between text-xs text-slate-400 mt-1">
                                    <span>Düşük</span><span>Yüksek</span>
                                </div>
                            </div>
                            <div>
                                <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                    <Brain size={16} className="text-red-500" />
                                    Stres Seviyesi: {stressLevel}/5
                                </label>
                                <input
                                    type="range" min={1} max={5} value={stressLevel}
                                    onChange={e => setStressLevel(parseInt(e.target.value))}
                                    className="w-full accent-red-500"
                                />
                                <div className="flex justify-between text-xs text-slate-400 mt-1">
                                    <span>Düşük</span><span>Yüksek</span>
                                </div>
                            </div>
                        </div>

                        {/* Note */}
                        <div className="mb-6">
                            <input
                                type="text"
                                value={note}
                                onChange={e => setNote(e.target.value)}
                                placeholder="Kısa bir not ekle (opsiyonel)..."
                                className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <button
                            onClick={handleSubmit}
                            disabled={selectedScore === 0 || submitting}
                            className="w-full py-3 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                        >
                            {submitting ? 'Gönderiliyor...' : todayMood.submitted ? 'Güncelle' : 'Gönder'}
                        </button>

                        {todayMood.submitted && (
                            <p className="text-center text-xs text-green-600 dark:text-green-400 mt-2 flex items-center justify-center gap-1">
                                <CheckCircle size={12} /> Bugünkü check-in tamamlandı
                            </p>
                        )}
                    </div>

                    {/* Personal Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                                    <Smile className="text-amber-500" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Ort. Mood</span>
                            </div>
                            <p className={`text-2xl font-bold ${getScoreColor(history.stats?.avg_score ?? 0)}`}>
                                {history.stats?.avg_score ?? '-'}/5
                            </p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                                    <Zap className="text-blue-500" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Ort. Enerji</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{history.stats?.avg_energy ?? '-'}/5</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-red-50 dark:bg-red-900/30 rounded-lg">
                                    <Brain className="text-red-500" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Ort. Stres</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{history.stats?.avg_stress ?? '-'}/5</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                                    <TrendingUp className="text-green-500" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Seri</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{history.stats?.streak ?? 0} gün</p>
                        </div>
                    </div>

                    {/* History Chart */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
                        <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Son 30 Günlük Mood Geçmişi</h3>
                        <div className="flex items-end gap-1 h-32 overflow-x-auto">
                            {history.entries.map((entry, i) => {
                                const opt = MOOD_OPTIONS.find(o => o.score === entry.score)
                                const height = (entry.score / 5) * 100
                                return (
                                    <div key={i} className="flex flex-col items-center flex-shrink-0" style={{ minWidth: '24px' }}>
                                        <span className="text-xs mb-1">{opt?.emoji}</span>
                                        <div
                                            className="w-4 rounded-t-sm transition-all"
                                            style={{ height: `${height}%`, backgroundColor: opt?.color || '#6b7280' }}
                                        />
                                        <span className="text-[8px] text-slate-400 mt-0.5">{entry.date.slice(5)}</span>
                                    </div>
                                )
                            })}
                            {history.entries.length === 0 && (
                                <p className="text-sm text-slate-400 w-full text-center py-8">Henüz veri yok</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Team Trend Tab */}
            {activeTab === 'trend' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                                    <Users className="text-green-600 dark:text-green-400" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Takım Wellbeing Skoru</span>
                            </div>
                            <p className="text-3xl font-bold text-slate-900 dark:text-white">{trend.team_wellbeing_score}%</p>
                        </div>
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                                    <Activity className="text-blue-600 dark:text-blue-400" size={20} />
                                </div>
                                <span className="text-sm text-slate-500 dark:text-slate-400">Toplam Yanıt</span>
                            </div>
                            <p className="text-3xl font-bold text-slate-900 dark:text-white">{trend.total_responses}</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
                        <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Takım Mood Trendi (Son 14 Gün)</h3>
                        <div className="space-y-3">
                            {trend.trend.map((point, i) => (
                                <div key={i} className="flex items-center gap-4">
                                    <span className="text-xs text-slate-400 w-16 shrink-0">{point.date.slice(5)}</span>
                                    <div className="flex-1 flex items-center gap-2">
                                        <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${(point.avg_score / 5) * 100}%`,
                                                    backgroundColor: MOOD_OPTIONS.find(o => o.score === Math.round(point.avg_score))?.color || '#6b7280',
                                                }}
                                            />
                                        </div>
                                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 w-8">{point.avg_score}</span>
                                        <span className="text-xs text-slate-400">({point.responses} yanıt)</span>
                                    </div>
                                </div>
                            ))}
                            {trend.trend.length === 0 && (
                                <p className="text-sm text-slate-400 text-center py-8">Henüz takım verisi yok</p>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Health Integration Tab */}
            {activeTab === 'health' && health && (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
                        <h3 className="font-semibold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
                            <Heart size={20} className="text-red-500" />
                            Health Matrix Entegrasyonu
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Wellbeing */}
                            <div className="text-center">
                                <div className="relative w-32 h-32 mx-auto mb-3">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor"
                                            className="text-slate-100 dark:text-slate-700" strokeWidth="8" />
                                        <circle cx="50" cy="50" r="40" fill="none"
                                            className={health.wellbeing_score >= 70 ? 'text-green-500' : health.wellbeing_score >= 50 ? 'text-amber-500' : 'text-red-500'}
                                            stroke="currentColor" strokeWidth="8" strokeLinecap="round"
                                            strokeDasharray={`${(health.wellbeing_score / 100) * 251.2} 251.2`} />
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <span className="text-2xl font-bold text-slate-900 dark:text-white">{health.wellbeing_score}%</span>
                                    </div>
                                </div>
                                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Wellbeing</p>
                            </div>
                            {/* Energy */}
                            <div className="text-center">
                                <div className="relative w-32 h-32 mx-auto mb-3">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor"
                                            className="text-slate-100 dark:text-slate-700" strokeWidth="8" />
                                        <circle cx="50" cy="50" r="40" fill="none"
                                            className="text-amber-500" stroke="currentColor" strokeWidth="8" strokeLinecap="round"
                                            strokeDasharray={`${(health.energy_score / 100) * 251.2} 251.2`} />
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <span className="text-2xl font-bold text-slate-900 dark:text-white">{health.energy_score}%</span>
                                    </div>
                                </div>
                                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Enerji</p>
                            </div>
                            {/* Stress (inverted) */}
                            <div className="text-center">
                                <div className="relative w-32 h-32 mx-auto mb-3">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor"
                                            className="text-slate-100 dark:text-slate-700" strokeWidth="8" />
                                        <circle cx="50" cy="50" r="40" fill="none"
                                            className={health.stress_score >= 70 ? 'text-green-500' : health.stress_score >= 50 ? 'text-amber-500' : 'text-red-500'}
                                            stroke="currentColor" strokeWidth="8" strokeLinecap="round"
                                            strokeDasharray={`${(health.stress_score / 100) * 251.2} 251.2`} />
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <span className="text-2xl font-bold text-slate-900 dark:text-white">{health.stress_score}%</span>
                                    </div>
                                </div>
                                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Stres Dayanıklılığı</p>
                            </div>
                        </div>
                        <div className="mt-6 text-center">
                            <span className={`px-4 py-2 rounded-xl text-sm font-medium ${
                                health.status === 'healthy'
                                    ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                    : health.status === 'warning'
                                        ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                                        : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                            }`}>
                                {health.status === 'healthy' ? 'Sağlıklı' : health.status === 'warning' ? 'Dikkat Gerekli' : 'Kritik'}
                            </span>
                            {health.sample_size !== undefined && (
                                <p className="text-xs text-slate-400 mt-2">{health.sample_size} veri noktasına dayalı (son 7 gün)</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
