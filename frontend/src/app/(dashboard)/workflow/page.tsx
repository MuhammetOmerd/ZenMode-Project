'use client'

import { useState, useEffect } from 'react'
import {
    Network, AlertTriangle, BrainCircuit, Zap, Loader2, CheckCircle2,
    Clock, Activity, ArrowRight, TrendingUp, Users, Link2, RefreshCw,
} from 'lucide-react'
import { workflowApi } from '@/lib/api'

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string; border: string }> = {
    done: { label: 'Tamamlandı', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
    in_progress: { label: 'Devam Ediyor', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
    blocked: { label: 'Bloke', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20' },
    planned: { label: 'Planlandı', color: 'text-zinc-400', bg: 'bg-white/5', border: 'border-white/10' },
}

function StatusBadge({ status }: { status: string }) {
    const s = STATUS_STYLES[status] ?? STATUS_STYLES['planned']
    return (
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${s.bg} ${s.border} ${s.color}`}>
            <span className={`w-1 h-1 rounded-full ${s.color.replace('text-', 'bg-')}`} />
            {s.label}
        </span>
    )
}

export default function WorkflowPage() {
    const [nodes, setNodes] = useState<any[]>([])
    const [deps, setDeps] = useState<any[]>([])
    const [bottlenecks, setBottlenecks] = useState<any[]>([])
    const [stats, setStats] = useState<any>(null)
    const [aiInsights, setAiInsights] = useState<any[]>([])
    const [aiSuggestions, setAiSuggestions] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'nodes' | 'dependencies' | 'ai'>('nodes')

    const fetchAll = async () => {
        setLoading(true)
        setError(null)
        try {
            const [n, d, b, s, ai, sg] = await Promise.all([
                workflowApi.listNodes(),
                workflowApi.listDependencies(),
                workflowApi.listBottlenecks(),
                workflowApi.stats(),
                workflowApi.aiInsights(),
                workflowApi.aiSuggestions(),
            ])
            setNodes(Array.isArray(n) ? n : [])
            setDeps(Array.isArray(d) ? d : [])
            setBottlenecks(Array.isArray(b) ? b : [])
            setStats(s)
            setAiInsights(Array.isArray(ai) ? ai : [])
            setAiSuggestions(Array.isArray(sg) ? sg : [])
        } catch (e: any) {
            setError(e?.message || 'Veri yükleme hatası')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchAll() }, [])

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="animate-spin text-zinc-400" size={32} />
            </div>
        )
    }

    if (error) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle size={32} className="text-red-400 mx-auto mb-3" />
                    <p className="text-zinc-400 text-sm">{error}</p>
                    <button onClick={fetchAll} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition-colors">
                        Tekrar Dene
                    </button>
                </div>
            </div>
        )
    }

    const topStats = [
        { label: 'Toplam Node', value: stats?.total_nodes ?? nodes.length, icon: Network, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
        { label: 'Bağımlılıklar', value: stats?.total_deps ?? deps.length, icon: Link2, color: 'text-violet-400', bg: 'bg-violet-500/10', border: 'border-violet-500/20' },
        { label: 'Darboğazlar', value: stats?.bottleneck_count ?? bottlenecks.length, icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
        { label: 'Ort. İlerleme', value: stats?.avg_progress != null ? `${Math.round(stats.avg_progress)}%` : nodes.length > 0 ? `${Math.round(nodes.reduce((a: number, n: any) => a + (n.progress ?? 0), 0) / nodes.length)}%` : '—', icon: Activity, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
    ]

    const tabNodes = nodes.filter((n: any) => n.status !== 'done').sort((a: any, b: any) => (a.phase ?? 0) - (b.phase ?? 0))
    const doneNodes = nodes.filter((n: any) => n.status === 'done')

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-white">İş Akışı & Bağımlılık</h1>
                    <p className="text-zinc-400 text-sm mt-0.5">Bağımlılık haritası, node yönetimi ve darboğaz analizi</p>
                </div>
                <button onClick={fetchAll} className="p-2 bg-secondary/50 border border-border rounded-lg text-zinc-400 hover:text-white transition-colors">
                    <RefreshCw size={14} />
                </button>
            </div>

            {/* Top Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {topStats.map((s) => (
                    <div key={s.label} className={`bg-secondary/50 p-5 rounded-2xl border border-border flex flex-col gap-3`}>
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">{s.label}</span>
                            <div className={`p-1.5 ${s.bg} rounded-lg border ${s.border}`}>
                                <s.icon size={14} className={s.color} />
                            </div>
                        </div>
                        <p className="text-2xl font-bold text-white">{s.value}</p>
                    </div>
                ))}
            </div>

            {/* Bottlenecks (if any) */}
            {bottlenecks.length > 0 && (
                <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <AlertTriangle size={15} className="text-amber-400" />
                        <h3 className="text-sm font-semibold text-white">Kritik Darboğazlar</h3>
                        <span className="text-[11px] px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-full">{bottlenecks.length} adet</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {bottlenecks.map((b: any) => (
                            <div key={b.id} className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3.5">
                                <div className="flex items-start justify-between mb-2">
                                    <h4 className="text-[13px] font-semibold text-white">{b.name ?? b.node_name ?? '—'}</h4>
                                    {b.delay && <span className="text-[10px] text-red-400 font-medium shrink-0 ml-2">{b.delay}</span>}
                                </div>
                                {b.team && (
                                    <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                                        <Users size={11} /> {b.team}
                                    </div>
                                )}
                                {b.reason && <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">{b.reason}</p>}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Tabs */}
            <div className="flex gap-1 p-1 bg-secondary/50 rounded-xl border border-border w-fit">
                {([['nodes', '🔷 Nodlar'], ['dependencies', '🔗 Bağımlılıklar'], ['ai', '🤖 YZ Analizi']] as const).map(([tab, label]) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-5 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === tab ? 'bg-primary text-primary-foreground shadow-sm' : 'text-zinc-400 hover:text-white'}`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Nodes Tab */}
            {activeTab === 'nodes' && (
                <div className="space-y-4">
                    {tabNodes.length === 0 && doneNodes.length === 0 ? (
                        <div className="bg-secondary/50 border border-border rounded-2xl p-10 text-center">
                            <Network size={32} className="text-zinc-700 mx-auto mb-3" />
                            <p className="text-zinc-400 text-sm">Henüz node yok</p>
                        </div>
                    ) : (
                        <>
                            {tabNodes.length > 0 && (
                                <div>
                                    <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-3 px-1">Aktif</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {tabNodes.map((node: any) => (
                                            <div key={node.id} className="bg-secondary/50 border border-border rounded-2xl p-4 hover:border-white/20 transition-colors">
                                                <div className="flex items-start justify-between mb-3">
                                                    <div>
                                                        <h4 className="text-[13px] font-semibold text-white mb-1">{node.name}</h4>
                                                        {node.team && (
                                                            <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                                                                <Users size={11} /> {node.team}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <StatusBadge status={node.status ?? 'planned'} />
                                                </div>

                                                {node.phase_label && (
                                                    <p className="text-[10px] text-zinc-600 mb-3">Faz {node.phase} · {node.phase_label}</p>
                                                )}

                                                {node.progress != null && (
                                                    <div>
                                                        <div className="flex justify-between text-[11px] text-zinc-500 mb-1.5">
                                                            <span className="flex items-center gap-1"><Clock size={11} /> İlerleme</span>
                                                            <span className="text-white">{node.progress}%</span>
                                                        </div>
                                                        <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${node.status === 'blocked' ? 'bg-red-500' : 'bg-blue-500'}`}
                                                                style={{ width: `${node.progress}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                {node.note && (
                                                    <p className="text-[11px] text-zinc-500 mt-3 leading-relaxed border-t border-white/[0.06] pt-3">{node.note}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {doneNodes.length > 0 && (
                                <div>
                                    <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-3 px-1">Tamamlanan ({doneNodes.length})</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {doneNodes.map((node: any) => (
                                            <div key={node.id} className="bg-white/[0.02] border border-white/[0.04] rounded-xl p-3.5 opacity-60">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="text-[13px] font-medium text-zinc-300">{node.name}</h4>
                                                    <CheckCircle2 size={14} className="text-emerald-400" />
                                                </div>
                                                {node.team && <p className="text-[11px] text-zinc-600 mt-1">{node.team}</p>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* Dependencies Tab */}
            {activeTab === 'dependencies' && (
                <div className="bg-secondary/50 rounded-2xl border border-border overflow-hidden">
                    <div className="p-5 border-b border-border flex items-center gap-2">
                        <Link2 size={15} className="text-zinc-400" />
                        <h3 className="text-sm font-semibold text-white">Bağımlılık Haritası</h3>
                        <span className="text-[11px] text-zinc-600 ml-auto">{deps.length} bağlantı</span>
                    </div>
                    {deps.length === 0 ? (
                        <div className="p-10 text-center">
                            <Link2 size={28} className="text-zinc-700 mx-auto mb-3" />
                            <p className="text-sm text-zinc-500">Henüz bağımlılık tanımlanmamış</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border">
                            {deps.map((dep: any, i: number) => {
                                const fromNode = nodes.find((n: any) => n.id === dep.from_node_id)
                                const toNode = nodes.find((n: any) => n.id === dep.to_node_id)
                                return (
                                    <div key={dep.id ?? i} className="flex items-center gap-4 px-5 py-3.5 hover:bg-white/[0.02] transition-colors">
                                        <div className="flex-1 min-w-0">
                                            <span className="text-[13px] font-medium text-white truncate">
                                                {fromNode?.name ?? dep.from_node_id}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <div
                                                className="w-8 h-px"
                                                style={{ background: dep.stroke_color ?? '#3f3f46', borderTop: dep.is_dashed ? '1px dashed' : '1px solid' }}
                                            />
                                            <ArrowRight size={12} className="text-zinc-500" />
                                        </div>
                                        <div className="flex-1 min-w-0 text-right">
                                            <span className="text-[13px] font-medium text-white truncate">
                                                {toNode?.name ?? dep.to_node_id}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* AI Tab */}
            {activeTab === 'ai' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* AI Insights */}
                    <div className="bg-secondary/50 rounded-2xl border border-border overflow-hidden">
                        <div className="p-5 border-b border-border flex items-center gap-2">
                            <BrainCircuit size={15} className="text-violet-400" />
                            <h3 className="text-sm font-semibold text-white">YZ İçgörüleri</h3>
                        </div>
                        {aiInsights.length === 0 ? (
                            <div className="p-8 text-center">
                                <BrainCircuit size={28} className="text-zinc-700 mx-auto mb-3" />
                                <p className="text-sm text-zinc-500">İçgörü verisi yok</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-border">
                                {aiInsights.map((ins: any, i: number) => (
                                    <div key={ins.id ?? i} className="p-4 hover:bg-white/[0.02] transition-colors">
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                            <h4 className="text-[13px] font-semibold text-white">{ins.title ?? ins.type}</h4>
                                            {ins.severity && (
                                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${ins.severity === 'high' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : ins.severity === 'medium' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
                                                    {ins.severity}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[12px] text-zinc-400 leading-relaxed">{ins.description ?? ins.content}</p>
                                        {ins.recommendation && (
                                            <p className="text-[11px] text-zinc-500 mt-2 leading-relaxed border-t border-white/[0.04] pt-2">
                                                <span className="text-zinc-400 font-medium">Öneri:</span> {ins.recommendation}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* AI Suggestions */}
                    <div className="bg-secondary/50 rounded-2xl border border-border overflow-hidden">
                        <div className="p-5 border-b border-border flex items-center gap-2">
                            <Zap size={15} className="text-amber-400" />
                            <h3 className="text-sm font-semibold text-white">YZ Önerileri</h3>
                        </div>
                        {aiSuggestions.length === 0 ? (
                            <div className="p-8 text-center">
                                <Zap size={28} className="text-zinc-700 mx-auto mb-3" />
                                <p className="text-sm text-zinc-500">Öneri verisi yok</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-border">
                                {aiSuggestions.map((sug: any, i: number) => (
                                    <div key={sug.id ?? i} className="p-4 hover:bg-white/[0.02] transition-colors">
                                        <div className="flex items-start justify-between gap-3 mb-2">
                                            <h4 className="text-[13px] font-semibold text-white">{sug.title}</h4>
                                            {sug.impact && (
                                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-400 shrink-0">
                                                    {sug.impact}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[12px] text-zinc-400 leading-relaxed">{sug.description}</p>
                                        {sug.action && (
                                            <button className="mt-3 text-[12px] text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 transition-colors">
                                                {sug.action} <ArrowRight size={12} />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
