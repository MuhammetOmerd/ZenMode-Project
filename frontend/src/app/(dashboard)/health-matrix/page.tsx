'use client'

import { useState, useEffect } from 'react'
import {
    Activity, Heart, AlertTriangle, DollarSign, Rocket, TrendingUp,
    BrainCircuit, Loader2, RefreshCw, Zap,
} from 'lucide-react'
import { healthApi } from '@/lib/api'

const ICON_MAP: Record<string, any> = {
    Heart, AlertTriangle, DollarSign, Rocket, BrainCircuit, Zap, Activity,
}

export default function HealthMatrixPage() {
    const [stats, setStats] = useState<any[]>([])
    const [departments, setDepartments] = useState<any[]>([])
    const [roi, setRoi] = useState<any[]>([])
    const [bottleneckMap, setBottleneckMap] = useState<any[]>([])
    const [aiInsight, setAiInsight] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [roiFilter, setRoiFilter] = useState('30')

    const fetchAll = async () => {
        setLoading(true)
        setError(null)
        try {
            const [s, d, r, b, a] = await Promise.all([
                healthApi.stats(),
                healthApi.departments(),
                healthApi.roi(),
                healthApi.bottleneckMap(),
                healthApi.aiInsight(),
            ])
            setStats(Array.isArray(s) ? s : [])
            setDepartments(Array.isArray(d) ? d : [])
            setRoi(Array.isArray(r) ? r : [])
            setBottleneckMap(Array.isArray(b) ? b : [])
            setAiInsight(a)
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

    const centerNode = bottleneckMap.find((n: any) => n.is_center)
    const edgeNodes = bottleneckMap.filter((n: any) => !n.is_center)
    const filteredRoi = roiFilter === '30' ? roi.slice(0, 3) : roi

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Sağlık Matrisi</h1>
                    <p className="text-slate-500 text-sm mt-0.5">Departman sağlığı, ROI ve proje nabzı takibi</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-full uppercase tracking-wider">
                        Operasyonel: Yüksek
                    </span>
                    <button onClick={fetchAll} className="p-2 bg-secondary/50 border border-border rounded-lg text-slate-500 hover:text-slate-900 transition-colors">
                        <RefreshCw size={14} />
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat: any) => {
                    const IconComp = ICON_MAP[stat.icon] || Activity
                    return (
                        <div key={stat.key} className="bg-secondary/50 p-5 rounded-2xl border border-border">
                            <div className="flex items-center justify-between mb-4">
                                <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                                    <IconComp size={15} className="text-slate-600" />
                                </div>
                                <span className={`text-[11px] font-semibold flex items-center gap-1 ${stat.is_alert ? 'text-amber-600' : 'text-emerald-600'}`}>
                                    <TrendingUp size={11} /> {stat.trend}
                                </span>
                            </div>
                            <p className="text-[12px] text-slate-500 mb-1">{stat.title}</p>
                            <p className="text-2xl font-bold text-slate-900">
                                {stat.value}
                                <span className="text-sm text-slate-500 font-medium ml-0.5">{stat.sub_text}</span>
                            </p>
                        </div>
                    )
                })}
            </div>

            {/* Middle: Departments + Bottleneck Map */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Departman Nabzı */}
                <div className="bg-secondary/50 p-6 rounded-2xl border border-border flex flex-col">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-sm font-semibold text-slate-900">Departman Nabzı</h3>
                        <span className="text-[11px] text-slate-500">{departments.length} departman</span>
                    </div>

                    <div className="space-y-5 flex-1">
                        {departments.slice(0, 4).map((dept: any) => (
                            <div key={dept.name}>
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-[13px] text-slate-600">{dept.name}</span>
                                    <span className="text-[12px] font-semibold text-slate-900">{dept.score}/100</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full ${dept.bar_color} transition-all duration-500`}
                                        style={{ width: `${dept.score}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* AI Insight */}
                    <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                            <BrainCircuit size={13} className="text-violet-600" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">YZ İçgörüleri</span>
                        </div>
                        <p className="text-[12px] text-slate-500 leading-relaxed">
                            {aiInsight?.description ?? 'Veri bekleniyor...'}
                        </p>
                    </div>
                </div>

                {/* Bottleneck Map */}
                <div className="lg:col-span-2 bg-slate-50 p-6 rounded-2xl border border-slate-200 relative overflow-hidden flex flex-col">
                    <div className="flex justify-between items-start mb-6 relative z-10">
                        <div>
                            <h3 className="text-sm font-semibold text-slate-900">Darboğaz Yayılım Haritası</h3>
                            <p className="text-[12px] text-slate-500 mt-1">Departmanlar arası bağımlılıkları görselleştirme</p>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-400" /> Kritik Yol
                        </div>
                    </div>

                    <div className="relative flex-1 w-full flex items-center justify-center min-h-[260px]">
                        <svg className="absolute inset-0 w-full h-full" style={{ zIndex: 0 }}>
                            {edgeNodes.map((node: any) => (
                                <line
                                    key={node.id}
                                    x1={`${node.position_pct_x}%`}
                                    y1={`${node.position_pct_y}%`}
                                    x2="50%"
                                    y2="50%"
                                    stroke={node.is_critical ? '#f87171' : '#3f3f46'}
                                    strokeWidth="1.5"
                                    strokeDasharray={node.is_critical ? '4 4' : undefined}
                                />
                            ))}
                        </svg>

                        {edgeNodes.map((node: any) => (
                            <div
                                key={node.id}
                                className={`absolute bg-secondary/80 border ${node.is_critical ? 'border-red-500/30' : 'border-slate-200'} p-2.5 rounded-xl text-center z-10 min-w-[100px]`}
                                style={{ top: `${node.position_pct_y}%`, left: `${node.position_pct_x}%`, transform: 'translate(-50%, -50%)' }}
                            >
                                <p className="text-[12px] font-semibold text-slate-900">{node.name}</p>
                                <p className={`text-[10px] mt-0.5 ${node.is_critical ? 'text-red-600' : 'text-slate-500'}`}>{node.delay}</p>
                            </div>
                        ))}

                        {centerNode && (
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-red-500/30 flex items-center justify-center z-10 bg-red-50">
                                <div className="text-center">
                                    <p className="text-[11px] font-bold text-red-600 tracking-wider">{centerNode.name}</p>
                                    <p className="text-[9px] text-red-500 uppercase tracking-widest mt-1">{centerNode.delay}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ROI Table */}
            <div className="bg-secondary/50 p-6 rounded-2xl border border-border">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-semibold text-slate-900">ROI & Etki İzleyici</h3>
                    <select
                        value={roiFilter}
                        onChange={(e) => setRoiFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 text-[12px] text-slate-600 rounded-lg px-3 py-1.5 outline-none hover:border-slate-300 transition-colors"
                    >
                        <option value="30">Son 30 Gün</option>
                        <option value="90">Son 90 Gün</option>
                        <option value="180">Son 6 Ay</option>
                    </select>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="text-[11px] font-medium text-slate-500 uppercase tracking-wider border-b border-slate-200">
                                <th className="pb-4 font-medium">Özellik Sürümü</th>
                                <th className="pb-4 font-medium">Çalışma Alanı</th>
                                <th className="pb-4 font-medium">Geliştirme Maliyeti</th>
                                <th className="pb-4 font-medium">Benimsenme Oranı</th>
                                <th className="pb-4 font-medium">Gelir Etkisi</th>
                                <th className="pb-4 text-right font-medium">Sağlık Durumu</th>
                            </tr>
                        </thead>
                        <tbody className="text-[13px]">
                            {filteredRoi.map((item: any, i: number) => {
                                const IconComp = ICON_MAP[item.icon] || BrainCircuit
                                const isEmerald = item.health_color === 'emerald'
                                return (
                                    <tr
                                        key={item.id}
                                        className={`${i < filteredRoi.length - 1 ? 'border-b border-slate-200' : ''} hover:bg-slate-50 transition-colors`}
                                    >
                                        <td className="py-4 flex items-center gap-3 font-semibold text-slate-900">
                                            <div className="bg-slate-50 p-1.5 rounded-md text-slate-500 border border-slate-200">
                                                <IconComp size={14} />
                                            </div>
                                            {item.name}
                                        </td>
                                        <td className="py-4 text-slate-500">{item.workspace}</td>
                                        <td className="py-4 font-medium text-slate-600">{item.dev_cost}</td>
                                        <td className="py-4 font-semibold text-emerald-600">{item.adoption_rate}</td>
                                        <td className="py-4 font-semibold text-emerald-600">{item.revenue_impact}</td>
                                        <td className="py-4 text-right">
                                            <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${isEmerald ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-blue-50 text-blue-600 border border-blue-200'}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${isEmerald ? 'bg-emerald-400' : 'bg-blue-400'}`} />
                                                {item.health_status}
                                            </span>
                                        </td>
                                    </tr>
                                )
                            })}
                            {filteredRoi.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-500 text-sm">
                                        Bu tarih aralığında veri bulunamadı.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
