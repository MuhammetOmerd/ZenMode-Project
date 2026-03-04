import React, { useState, useEffect, useRef } from 'react';
import {
    X, Download, FileText, Heart, AlertTriangle,
    TrendingUp, Building2, DollarSign, BrainCircuit,
    Loader2, CheckCircle2, Printer
} from 'lucide-react';
import { healthApi, dashboardApi } from '../lib/api';
import type { HealthStat, Department, RoiItem, BottleneckMapNode, AiInsight, DashboardSummary } from '../lib/api';

interface HealthReportModalProps {
    isOpen: boolean;
    onClose: () => void;
}

interface ReportData {
    stats: HealthStat[];
    departments: Department[];
    roi: RoiItem[];
    bottleneckMap: BottleneckMapNode[];
    aiInsight: AiInsight;
    summary: DashboardSummary;
    generatedAt: string;
}

export default function HealthReportModal({ isOpen, onClose }: HealthReportModalProps) {
    const [loading, setLoading] = useState(true);
    const [reportData, setReportData] = useState<ReportData | null>(null);
    const reportRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        setLoading(true);

        Promise.all([
            healthApi.getStats(),
            healthApi.getDepartments(),
            healthApi.getRoi(),
            healthApi.getBottleneckMap(),
            healthApi.getAiInsight(),
            dashboardApi.getSummary(),
        ])
            .then(([stats, departments, roi, bottleneckMap, aiInsight, summary]) => {
                setReportData({
                    stats,
                    departments,
                    roi,
                    bottleneckMap,
                    aiInsight,
                    summary,
                    generatedAt: new Date().toLocaleString('tr-TR', {
                        year: 'numeric', month: 'long', day: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                    }),
                });
            })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, [isOpen]);

    const handlePrint = () => {
        if (!reportRef.current) return;
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;
        printWindow.document.write(`
      <html>
        <head>
          <title>Sağlık Matrisi Raporu</title>
          <style>
            body { font-family: 'Inter', system-ui, sans-serif; color: #18181b; padding: 40px; max-width: 900px; margin: 0 auto; }
            h1 { font-size: 22px; margin-bottom: 4px; }
            h2 { font-size: 16px; margin-top: 28px; margin-bottom: 12px; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; }
            h3 { font-size: 14px; margin-top: 12px; }
            .meta { color: #71717a; font-size: 12px; margin-bottom: 24px; }
            .stat-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 20px; }
            .stat-card { border: 1px solid #e4e4e7; border-radius: 8px; padding: 12px; }
            .stat-label { font-size: 11px; color: #71717a; text-transform: uppercase; letter-spacing: 0.05em; }
            .stat-value { font-size: 20px; font-weight: 600; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
            th { text-align: left; font-size: 11px; text-transform: uppercase; color: #71717a; padding: 8px 12px; border-bottom: 1px solid #e4e4e7; }
            td { padding: 8px 12px; border-bottom: 1px solid #f4f4f5; }
            .bar-container { width: 100px; height: 6px; background: #f4f4f5; border-radius: 3px; display: inline-block; vertical-align: middle; margin-right: 8px; }
            .bar-fill { height: 100%; border-radius: 3px; background: #18181b; }
            .ai-box { background: #f9fafb; border: 1px solid #e4e4e7; border-radius: 8px; padding: 12px; font-size: 12px; line-height: 1.6; margin-top: 8px; }
            .footer { margin-top: 40px; padding-top: 12px; border-top: 1px solid #e4e4e7; font-size: 11px; color: #a1a1aa; text-align: center; }
            @media print { body { padding: 20px; } }
          </style>
        </head>
        <body>${reportRef.current.innerHTML}
          <div class="footer">Bu rapor TeamAI Hub Sağlık Matrisi modülü tarafından otomatik oluşturulmuştur.</div>
        </body>
      </html>
    `);
        printWindow.document.close();
        printWindow.print();
    };

    const handleDownloadText = () => {
        if (!reportData) return;
        const { stats, departments, roi, bottleneckMap, aiInsight, generatedAt, summary } = reportData;

        let text = `SAĞLIK MATRİSİ RAPORU\n`;
        text += `Oluşturulma: ${generatedAt}\n`;
        text += `${'═'.repeat(50)}\n\n`;

        text += `GENEL ÖZET\n${'─'.repeat(30)}\n`;
        text += `Genel Sağlık Skoru: ${summary?.health?.score ?? '—'}\n`;
        text += `Trend: ${summary?.health?.trend ?? '—'}\n`;
        text += `Toplam Gecikme: ${summary?.totalDelayDays ?? '—'} İş Günü\n\n`;

        text += `SAĞLIK İSTATİSTİKLERİ\n${'─'.repeat(30)}\n`;
        stats.forEach(s => { text += `  ${s.title}: ${s.value} ${s.sub_text} (${s.trend})\n`; });
        text += '\n';

        text += `DEPARTMAN SKORLARI\n${'─'.repeat(30)}\n`;
        departments.forEach(d => { text += `  ${d.name}: ${d.score}/100\n`; });
        text += '\n';

        text += `DARBOĞAZ HARİTASI\n${'─'.repeat(30)}\n`;
        bottleneckMap.forEach(n => {
            text += `  ${n.name}: ${n.delay}${n.is_critical ? ' [KRİTİK]' : ''}${n.is_center ? ' [MERKEZ]' : ''}\n`;
        });
        text += '\n';

        text += `ROI & ETKİ İZLEYİCİ\n${'─'.repeat(30)}\n`;
        roi.forEach(r => {
            text += `  ${r.name} | Maliyet: ${r.dev_cost} | Benimseme: ${r.adoption_rate} | Gelir: ${r.revenue_impact} | Durum: ${r.health_status}\n`;
        });
        text += '\n';

        text += `YZ İÇGÖRÜSÜ\n${'─'.repeat(30)}\n`;
        text += `  ${aiInsight.description}\n\n`;

        text += `${'═'.repeat(50)}\n`;
        text += `TeamAI Hub - Sağlık Matrisi Raporu\n`;

        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `saglik-raporu-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col"
                style={{ animation: 'reportFadeIn 0.3s ease-out' }}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="bg-zinc-900 p-2 rounded-lg text-white">
                            <FileText size={16} />
                        </div>
                        <div>
                            <h2 className="text-[15px] font-semibold text-zinc-900">Sağlık Matrisi Raporu</h2>
                            {reportData && (
                                <p className="text-[11px] text-zinc-500 mt-0.5">{reportData.generatedAt}</p>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handlePrint}
                            disabled={loading}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 rounded-lg border border-zinc-200/80 transition-all disabled:opacity-50"
                        >
                            <Printer size={13} />
                            Yazdır
                        </button>
                        <button
                            onClick={handleDownloadText}
                            disabled={loading}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg shadow-sm transition-all disabled:opacity-50"
                        >
                            <Download size={13} />
                            İndir (.txt)
                        </button>
                        <button
                            onClick={onClose}
                            className="text-zinc-400 hover:text-zinc-900 transition-colors p-1.5 rounded-lg hover:bg-zinc-100 ml-1"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto px-6 py-5">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <Loader2 className="animate-spin text-zinc-400 mb-3" size={28} />
                            <p className="text-sm text-zinc-500">Rapor oluşturuluyor...</p>
                        </div>
                    ) : reportData ? (
                        <div ref={reportRef}>
                            <h1 style={{ fontSize: '22px', fontWeight: 600, marginBottom: '4px' }}>Sağlık Matrisi Raporu</h1>
                            <p className="meta" style={{ color: '#71717a', fontSize: '12px', marginBottom: '24px' }}>
                                Oluşturulma: {reportData.generatedAt} &nbsp;•&nbsp; TeamAI Hub
                            </p>

                            {/* Summary Stats */}
                            <h2 style={{ fontSize: '14px', fontWeight: 600, marginTop: '20px', marginBottom: '12px', borderBottom: '1px solid #e4e4e7', paddingBottom: '6px' }}>
                                <span className="inline-flex items-center gap-2">
                                    <Heart size={14} className="text-zinc-700" /> Genel Özet
                                </span>
                            </h2>
                            <div className="grid grid-cols-2 gap-3 mb-5">
                                <div className="border border-zinc-200 rounded-xl p-4">
                                    <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">Genel Sağlık Skoru</p>
                                    <p className="text-2xl font-semibold text-zinc-900 mt-1">{reportData.summary?.health?.score ?? '—'}</p>
                                    <p className="text-[11px] text-emerald-500 font-medium mt-0.5">{reportData.summary?.health?.trend ?? ''}</p>
                                </div>
                                <div className="border border-zinc-200 rounded-xl p-4">
                                    <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">Toplam Gecikme</p>
                                    <p className="text-2xl font-semibold text-zinc-900 mt-1">{reportData.summary?.totalDelayDays ?? '—'}</p>
                                    <p className="text-[11px] text-zinc-500 font-medium mt-0.5">İş Günü</p>
                                </div>
                            </div>

                            {/* Stat Cards */}
                            <h2 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '12px', borderBottom: '1px solid #e4e4e7', paddingBottom: '6px' }}>
                                <span className="inline-flex items-center gap-2">
                                    <TrendingUp size={14} className="text-zinc-700" /> Sağlık İstatistikleri
                                </span>
                            </h2>
                            <div className="grid grid-cols-2 gap-3 mb-5">
                                {reportData.stats.map((stat) => (
                                    <div key={stat.key} className="border border-zinc-200 rounded-xl p-4">
                                        <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">{stat.title}</p>
                                        <p className="text-xl font-semibold text-zinc-900 mt-1">{stat.value}<span className="text-sm text-zinc-400 ml-1">{stat.sub_text}</span></p>
                                        <p className={`text-[11px] font-medium mt-0.5 ${stat.is_alert ? 'text-amber-500' : 'text-emerald-500'}`}>
                                            {stat.trend}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            {/* Departments */}
                            <h2 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '12px', borderBottom: '1px solid #e4e4e7', paddingBottom: '6px' }}>
                                <span className="inline-flex items-center gap-2">
                                    <Building2 size={14} className="text-zinc-700" /> Departman Skorları
                                </span>
                            </h2>
                            <table className="w-full text-left border-collapse mb-5">
                                <thead>
                                    <tr className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-200">
                                        <th className="pb-3 font-medium">Departman</th>
                                        <th className="pb-3 font-medium">Skor</th>
                                        <th className="pb-3 font-medium w-40">Performans</th>
                                    </tr>
                                </thead>
                                <tbody className="text-[13px]">
                                    {reportData.departments.map((dept) => (
                                        <tr key={dept.id} className="border-b border-zinc-50">
                                            <td className="py-3 font-medium text-zinc-900">{dept.name}</td>
                                            <td className="py-3 font-semibold text-zinc-700">{dept.score}/100</td>
                                            <td className="py-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                                                        <div className="h-full bg-zinc-900 rounded-full" style={{ width: `${dept.score}%` }} />
                                                    </div>
                                                    <span className={`text-[11px] font-medium ${dept.score >= 80 ? 'text-emerald-600' : dept.score >= 60 ? 'text-amber-500' : 'text-red-500'}`}>
                                                        {dept.score >= 80 ? 'İyi' : dept.score >= 60 ? 'Orta' : 'Düşük'}
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* Bottleneck Map */}
                            <h2 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '12px', borderBottom: '1px solid #e4e4e7', paddingBottom: '6px' }}>
                                <span className="inline-flex items-center gap-2">
                                    <AlertTriangle size={14} className="text-zinc-700" /> Darboğaz Analizi
                                </span>
                            </h2>
                            <table className="w-full text-left border-collapse mb-5">
                                <thead>
                                    <tr className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-200">
                                        <th className="pb-3 font-medium">Bileşen</th>
                                        <th className="pb-3 font-medium">Gecikme</th>
                                        <th className="pb-3 font-medium">Durum</th>
                                    </tr>
                                </thead>
                                <tbody className="text-[13px]">
                                    {reportData.bottleneckMap.map((node) => (
                                        <tr key={node.id} className="border-b border-zinc-50">
                                            <td className="py-3 font-medium text-zinc-900">{node.name}</td>
                                            <td className="py-3 text-zinc-600">{node.delay}</td>
                                            <td className="py-3">
                                                {node.is_critical ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Kritik
                                                    </span>
                                                ) : node.is_center ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-full">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-red-600" /> Merkez
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                                                        <CheckCircle2 size={10} /> Normal
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* ROI */}
                            <h2 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '12px', borderBottom: '1px solid #e4e4e7', paddingBottom: '6px' }}>
                                <span className="inline-flex items-center gap-2">
                                    <DollarSign size={14} className="text-zinc-700" /> ROI & Etki İzleyici
                                </span>
                            </h2>
                            <table className="w-full text-left border-collapse mb-5">
                                <thead>
                                    <tr className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-200">
                                        <th className="pb-3 font-medium">Özellik</th>
                                        <th className="pb-3 font-medium">Maliyet</th>
                                        <th className="pb-3 font-medium">Benimseme</th>
                                        <th className="pb-3 font-medium">Gelir Etkisi</th>
                                        <th className="pb-3 font-medium">Durum</th>
                                    </tr>
                                </thead>
                                <tbody className="text-[13px]">
                                    {reportData.roi.map((item) => (
                                        <tr key={item.id} className="border-b border-zinc-50">
                                            <td className="py-3 font-medium text-zinc-900">{item.name}</td>
                                            <td className="py-3 text-zinc-600">{item.dev_cost}</td>
                                            <td className="py-3 text-emerald-600 font-semibold">{item.adoption_rate}</td>
                                            <td className="py-3 text-emerald-600 font-semibold">{item.revenue_impact}</td>
                                            <td className="py-3">
                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> {item.health_status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* AI Insight */}
                            <h2 style={{ fontSize: '14px', fontWeight: 600, marginTop: '24px', marginBottom: '12px', borderBottom: '1px solid #e4e4e7', paddingBottom: '6px' }}>
                                <span className="inline-flex items-center gap-2">
                                    <BrainCircuit size={14} className="text-zinc-700" /> YZ İçgörüsü
                                </span>
                            </h2>
                            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4">
                                <p className="text-[13px] text-zinc-600 leading-relaxed">{reportData.aiInsight.description}</p>
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>

            <style>{`
        @keyframes reportFadeIn {
          from { transform: scale(0.95) translateY(10px); opacity: 0; }
          to { transform: scale(1) translateY(0); opacity: 1; }
        }
      `}</style>
        </div>
    );
}
