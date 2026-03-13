'use client'

import { useState, useEffect } from 'react'
import {
    AlertTriangle, CheckCircle2, Zap, Heart, TrendingUp, BarChart3,
    Play, Download, Plus, Loader2, ArrowRight, ArrowUpRight, ArrowDownRight, X,
} from 'lucide-react'
import { riskApi, exportApi } from '@/lib/api'

const ICON_MAP: Record<string, any> = { CheckCircle2, Zap, AlertTriangle, Heart }

function SimulationModal({ result, onClose }: { result: any; onClose: () => void }) {
    const riskColor = (level: string) => {
        if (['Çok Düşük', 'Düşük'].includes(level)) return 'text-emerald-600 bg-emerald-50 border-emerald-200'
        if (level === 'Orta') return 'text-amber-600 bg-amber-50 border-amber-200'
        return 'text-red-600 bg-red-50 border-red-200'
    }
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
            <div className="relative bg-secondary border border-border w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl shadow-2xl">
                {/* Header */}
                <div className="sticky top-0 bg-secondary border-b border-border p-5 flex items-center justify-between rounded-t-2xl z-10">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Simülasyon Tamamlandı</span>
                        </div>
                        <h2 className="text-base font-semibold text-slate-900">Risk Analiz Sonuçları</h2>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-500 hover:text-slate-900">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-5 space-y-5">
                    {/* Risk Level */}
                    <div className="flex items-center justify-between">
                        <span className="text-[13px] text-slate-500">Genel Risk Seviyesi</span>
                        <span className={`text-sm font-bold px-3 py-1.5 rounded-lg border ${riskColor(result.riskLevel)}`}>
                            {result.riskLevel}
                        </span>
                    </div>

                    {/* Stat Changes */}
                    <div>
                        <h3 className="text-[13px] font-semibold text-slate-900 mb-3 flex items-center gap-2">
                            <BarChart3 size={14} className="text-slate-500" /> Metrik Değişimleri
                        </h3>
                        <div className="grid grid-cols-2 gap-2.5">
                            {result.statChanges?.map((change: any) => (
                                <div key={change.key} className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                                    <div className="text-[11px] text-slate-500 mb-1.5">{change.title}</div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[13px] text-slate-500 line-through">{change.oldValue}</span>
                                        <ArrowRight size={12} className="text-slate-500" />
                                        <span className="text-[14px] font-bold text-slate-900">{change.newValue}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Scenario Changes */}
                    {result.scenarioChanges?.length > 0 && (
                        <div>
                            <h3 className="text-[13px] font-semibold text-slate-900 mb-3 flex items-center gap-2">
                                <AlertTriangle size={14} className="text-slate-500" /> Senaryo Güven Değişimleri
                            </h3>
                            <div className="space-y-2">
                                {result.scenarioChanges.map((sc: any) => {
                                    const diff = sc.newConfidence - sc.oldConfidence
                                    return (
                                        <div key={sc.name} className="flex items-center justify-between bg-slate-50 rounded-xl p-3 border border-slate-200">
                                            <div className="flex items-center gap-2.5">
                                                <span className={`w-1.5 h-1.5 rounded-full ${sc.type === 'optimistic' ? 'bg-emerald-400' : sc.type === 'pessimistic' ? 'bg-amber-400' : 'bg-blue-400'}`} />
                                                <span className="text-[13px] text-slate-900">{sc.name}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-[12px] text-slate-500">{sc.oldConfidence}%</span>
                                                <ArrowRight size={10} className="text-slate-500" />
                                                <span className="text-[13px] font-bold text-slate-900">{sc.newConfidence}%</span>
                                                <span className={`flex items-center text-[11px] font-medium ${diff >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                    {diff >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                                    {Math.abs(diff)}
                                                </span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* Summary */}
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Özet</span>
                        </div>
                        <p className="text-[13px] text-slate-600 leading-relaxed">{result.summary}</p>
                        <p className="text-[10px] text-slate-500 mt-2">{new Date(result.timestamp).toLocaleString('tr-TR')}</p>
                    </div>
                </div>

                <div className="sticky bottom-0 bg-secondary border-t border-border p-4 rounded-b-2xl">
                    <button onClick={onClose} className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-500 transition-colors">
                        Kapat
                    </button>
                </div>
            </div>
        </div>
    )
}

export default function RisksPage() {
    const [stats, setStats] = useState<any[]>([])
    const [timeline, setTimeline] = useState<any[]>([])
    const [heatmap, setHeatmap] = useState<any[]>([])
    const [scenarios, setScenarios] = useState<any[]>([])
    const [suggestions, setSuggestions] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [simulating, setSimulating] = useState(false)
    const [simResult, setSimResult] = useState<any>(null)
    const [timelineFilter, setTimelineFilter] = useState('daily')
    const [showAllSuggestions, setShowAllSuggestions] = useState(false)
    const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set())
    const [applyingId, setApplyingId] = useState<string | null>(null)

    const fetchAll = async () => {
        setLoading(true)
        setError(null)
        try {
            const [s, t, h, sc, sg] = await Promise.all([
                riskApi.stats(),
                riskApi.timeline(),
                riskApi.heatmap(),
                riskApi.scenarios(),
                riskApi.suggestions(),
            ])
            setStats(Array.isArray(s) ? s : [])
            setTimeline(Array.isArray(t) ? t : [])
            setHeatmap(Array.isArray(h) ? h : [])
            setScenarios(Array.isArray(sc) ? sc : [])
            setSuggestions(Array.isArray(sg) ? sg : [])
        } catch (e: any) {
            setError(e?.message || 'Veri yükleme hatası')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchAll() }, [])

    const handleSimulate = async () => {
        setSimulating(true)
        try {
            const result = await riskApi.simulate()
            setSimResult(result)
        } catch {
            // silent
        } finally {
            setSimulating(false)
        }
    }

    const handleApply = (id: string) => {
        setApplyingId(id)
        setTimeout(() => {
            setApplyingId(null)
            setAppliedIds(prev => new Set(prev).add(id))
        }, 800)
    }

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="animate-spin text-slate-500" size={32} />
            </div>
        )
    }

    if (error) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle size={32} className="text-red-600 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm">{error}</p>
                    <button onClick={fetchAll} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition-colors">
                        Tekrar Dene
                    </button>
                </div>
            </div>
        )
    }

    const displayedSuggestions = showAllSuggestions ? suggestions : suggestions.slice(0, 2)

    return (
        <div className="space-y-6">
            {simResult && <SimulationModal result={simResult} onClose={() => { setSimResult(null); fetchAll() }} />}

            {/* Header */}
            <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-50 border border-slate-200 text-slate-500 rounded-full uppercase tracking-widest">Canlı Simülasyon</span>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900">Risk Simülasyon Panosu</h1>
                    <p className="text-slate-500 text-sm mt-0.5">Kurumsal proje yaşam döngüleri için yapay zeka destekli tahmine dayalı modelleme</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => exportApi.dashboard().then(d => { const a = document.createElement('a'); a.href = 'data:text/plain,' + encodeURIComponent(d); a.download = 'rapor.txt'; a.click() }).catch(() => {})}
                        className="flex items-center gap-2 px-4 py-2 bg-secondary/50 border border-border rounded-lg text-[13px] font-medium text-slate-600 hover:text-slate-900 hover:bg-secondary transition-all"
                    >
                        <Download size={14} /> Dışa Aktar
                    </button>
                    <button
                        onClick={handleSimulate}
                        disabled={simulating}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {simulating ? <><Loader2 size={14} className="animate-spin" /> Çalışıyor...</> : <><Play size={14} fill="currentColor" /> Simülasyonu Çalıştır</>}
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat: any) => {
                    const IconComp = ICON_MAP[stat.icon] || CheckCircle2
                    return (
                        <div key={stat.key} className="bg-secondary/50 p-5 rounded-2xl border border-border">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-[13px] text-slate-500">{stat.title}</span>
                                <IconComp size={16} className={stat.icon_color ?? 'text-slate-500'} />
                            </div>
                            <div className="flex items-baseline gap-1 mb-2">
                                <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                                {stat.unit && <p className="text-sm text-slate-500">{stat.unit}</p>}
                            </div>
                            {stat.has_bar === 1 && (
                                <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden mb-2.5">
                                    <div className="h-full bg-blue-500 w-1/4 rounded-full" />
                                </div>
                            )}
                            <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                {stat.trend_up
                                    ? <TrendingUp size={11} className="text-emerald-600" />
                                    : <TrendingUp size={11} className="text-red-600 rotate-180" />}
                                {stat.trend}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Timeline + Heatmap */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Timeline */}
                <div className="lg:col-span-2 bg-secondary/50 p-6 rounded-2xl border border-border">
                    <div className="flex justify-between items-center mb-8">
                        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                            <BarChart3 size={15} className="text-slate-500" /> Tahmini Zaman Çizelgesi
                        </h3>
                        <div className="flex bg-slate-50 p-0.5 rounded-lg border border-slate-200">
                            {['daily', 'weekly'].map(f => (
                                <button
                                    key={f}
                                    onClick={() => setTimelineFilter(f)}
                                    className={`px-3 py-1 text-[11px] font-medium rounded-md transition-colors ${timelineFilter === f ? 'bg-slate-100 text-slate-900 border border-slate-200' : 'text-slate-500 hover:text-slate-900'}`}
                                >
                                    {f === 'daily' ? 'Günlük' : 'Haftalık'}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="h-52 flex items-end gap-3">
                        {timeline.map((item: any, idx: number) => (
                            <div key={item.id} className="flex-1 flex flex-col justify-end group relative h-full">
                                <div
                                    className={`w-full rounded-t-md transition-all duration-500 ${item.is_current ? 'bg-blue-500' : 'bg-slate-100 group-hover:bg-slate-200'}`}
                                    style={{ height: `${timelineFilter === 'weekly' ? Math.min(100, item.value * 1.5) : item.value}%` }}
                                />
                                {item.is_current === 1 && (
                                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded-full border border-slate-200 whitespace-nowrap">
                                        MEVCUT
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-between mt-4 text-[11px] text-slate-500 uppercase tracking-wider">
                        {timeline.map((item: any) => (
                            <span key={item.id}>{timelineFilter === 'daily' ? item.label : `H${item.label.replace(/[^0-9]/g, '')}`}</span>
                        ))}
                    </div>
                </div>

                {/* Heatmap */}
                <div className="bg-secondary/50 p-6 rounded-2xl border border-border flex flex-col">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-6">
                        <AlertTriangle size={15} className="text-slate-500" /> Risk Isı Haritası
                    </h3>
                    <div className="grid grid-cols-4 gap-1.5 mb-4 flex-1">
                        {heatmap.map((cell: any) => (
                            <div
                                key={cell.id}
                                className={`rounded-md flex items-center justify-center text-[11px] font-medium transition-all hover:scale-110 cursor-pointer ${cell.color_class}`}
                            >
                                {typeof cell.value === 'number' ? cell.value.toFixed(1) : cell.value}
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 uppercase tracking-wider mb-4">
                        <span>Olasılık</span>
                        <span>Etki</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                            Kırmızı bölge, Faz 4 Veritabanı Geçişindeki kritik yolları gösterir.
                        </p>
                    </div>
                </div>
            </div>

            {/* Scenarios + Suggestions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Scenarios Table */}
                <div className="lg:col-span-2 bg-secondary/50 p-6 rounded-2xl border border-border">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-6">
                        <ArrowRight size={15} className="text-slate-500" /> Senaryo Karşılaştırması
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-[11px] font-medium text-slate-500 uppercase tracking-wider border-b border-slate-200">
                                    <th className="pb-4 font-medium">Senaryo Türü</th>
                                    <th className="pb-4 font-medium">Tahmini Bitiş</th>
                                    <th className="pb-4 font-medium">Maliyet Farkı</th>
                                    <th className="pb-4 font-medium">Güven</th>
                                    <th className="pb-4 text-right font-medium">Aksiyon</th>
                                </tr>
                            </thead>
                            <tbody className="text-[13px]">
                                {scenarios.map((sc: any, i: number) => {
                                    const isActive = sc.is_active || appliedIds.has(sc.id)
                                    const isApplying = applyingId === sc.id
                                    return (
                                        <tr key={sc.id} className={`${i < scenarios.length - 1 ? 'border-b border-slate-200' : ''} hover:bg-slate-50 transition-colors`}>
                                            <td className="py-4 flex items-center gap-2.5 font-medium text-slate-900">
                                                <span className={`w-1.5 h-1.5 rounded-full ${sc.dot_color}`} />
                                                {sc.name}
                                            </td>
                                            <td className="py-4 text-slate-500">{sc.estimated_end}</td>
                                            <td className={`py-4 font-medium ${sc.type === 'optimistic' ? 'text-emerald-600' : sc.type === 'pessimistic' ? 'text-amber-600' : 'text-slate-500'}`}>
                                                {sc.cost_diff}
                                            </td>
                                            <td className="py-4">
                                                <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className={`h-full ${sc.dot_color} rounded-full`} style={{ width: `${sc.confidence}%` }} />
                                                </div>
                                            </td>
                                            <td className="py-4 text-right">
                                                {isActive ? (
                                                    <span className="bg-slate-50 text-slate-500 text-[10px] font-semibold px-2 py-1 rounded-md border border-slate-200">Aktif</span>
                                                ) : (
                                                    <button
                                                        onClick={() => handleApply(sc.id)}
                                                        disabled={isApplying}
                                                        className="text-slate-900 font-medium text-[12px] hover:text-blue-600 transition-colors disabled:opacity-50 flex items-center gap-1 justify-end w-full"
                                                    >
                                                        {isApplying ? <Loader2 size={12} className="animate-spin" /> : 'Uygula'}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* AI Suggestions */}
                <div className="bg-secondary/50 p-6 rounded-2xl border border-border">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-6">
                        <Zap size={15} className="text-slate-500" /> YZ Çözüm Önerileri
                    </h3>
                    <div className="space-y-4">
                        {displayedSuggestions.map((sug: any) => (
                            <div key={sug.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-200 transition-colors">
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{sug.title}</span>
                                    {sug.impact && (
                                        <span className="text-[10px] font-semibold bg-slate-50 border border-slate-200 text-slate-500 px-1.5 py-0.5 rounded">{sug.impact}</span>
                                    )}
                                </div>
                                <p className="text-[13px] text-slate-500 mb-3 leading-relaxed">{sug.description}</p>
                                {sug.recommendation && (
                                    <div className="text-[12px] text-slate-500 border-t border-slate-200 pt-3">
                                        <span className="font-medium text-slate-900">Öneri:</span> {sug.recommendation}
                                    </div>
                                )}
                            </div>
                        ))}
                        {suggestions.length > 2 && (
                            <button
                                onClick={() => setShowAllSuggestions(!showAllSuggestions)}
                                className="w-full py-2.5 border border-dashed border-slate-200 rounded-xl text-[13px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center gap-2 transition-all"
                            >
                                {showAllSuggestions ? 'Gizle' : <><Plus size={14} /> Tüm Stratejileri Gör</>}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
