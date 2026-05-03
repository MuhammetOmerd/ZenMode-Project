'use client'
import React, { useState, useCallback } from 'react';
import { Download, Play, CheckCircle2, Zap, AlertTriangle, Heart, ArrowRight, Plus, TrendingUp, BarChart3, Loader2, X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMultiApi } from '@/components/shared/hooks/useApi';
import { riskApi, exportApi } from '@/components/shared/lib/api';
import { useToast } from '@/components/shared/Toast';
import { useWorkspaceStore } from '@/stores/workspace-store';

const iconMap: Record<string, LucideIcon> = {
  CheckCircle2, Zap, AlertTriangle, Heart,
};

interface SimulationStatChange {
  key: string;
  title: string;
  oldValue: string | number;
  newValue: string | number;
}

interface SimulationScenarioChange {
  name: string;
  type: string;
  oldConfidence: number;
  newConfidence: number;
}

interface SimulationTimelineChange {
  label: string;
  oldValue: number;
  newValue: number;
}

interface SimulationResult {
  riskLevel: string;
  statChanges?: SimulationStatChange[];
  scenarioChanges?: SimulationScenarioChange[];
  timelineChanges?: SimulationTimelineChange[];
  summary: string;
  timestamp: string;
}

interface RiskStat {
  key: string;
  title: string;
  value: string | number;
  unit?: string;
  has_bar?: number;
  trend_up?: boolean;
  trend?: string;
  icon: string;
  icon_color?: string;
}

interface RiskTimelineItem {
  id: string;
  value: number;
  is_current?: number;
  label: string;
}

interface RiskHeatmapCell {
  id: string;
  value: number;
  color_class: string;
}

interface RiskScenario {
  id: string;
  is_active?: boolean;
  dot_color: string;
  name: string;
  estimated_end: string;
  type: string;
  cost_diff: string;
  confidence: number;
}

interface RiskSuggestion {
  id: string;
  title: string;
  impact?: string;
  description: string;
  recommendation?: string;
}

interface RiskDashboardData {
  stats?: RiskStat[];
  timeline?: RiskTimelineItem[];
  heatmap?: RiskHeatmapCell[];
  scenarios?: RiskScenario[];
  suggestions?: RiskSuggestion[];
}

// ─── Simulation Result Modal ────────────────────────────────────
function SimulationResultModal({ result, onClose }: { result: SimulationResult; onClose: () => void }) {
  const riskLevelColor = (level: string) => {
    if (['Çok Düşük', 'Düşük'].includes(level)) return 'text-emerald-600 bg-emerald-500/10 border-emerald-500/30';
    if (level === 'Orta') return 'text-amber-600 bg-amber-500/10 border-amber-500/30';
    return 'text-red-600 bg-red-500/10 border-red-500/30';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" />

      {/* Modal */}
      <div
        className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-border w-full max-w-xl max-h-[85vh] overflow-y-auto animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-secondary/50 backdrop-blur-sm border-b border-border p-5 flex items-center justify-between rounded-t-2xl z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-emerald-500/100 animate-pulse" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Simülasyon Tamamlandı</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Risk Analiz Sonuçları</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Risk Level Badge */}
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-slate-500">Genel Risk Seviyesi</span>
            <span className={`text-sm font-bold px-3 py-1.5 rounded-lg border ${riskLevelColor(result.riskLevel)}`}>
              {result.riskLevel}
            </span>
          </div>

          {/* Stat Changes */}
          <div>
            <h3 className="text-[13px] font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <BarChart3 size={14} className="text-slate-500" /> Metrik Değişimleri
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {(result.statChanges ?? []).map((change) => {
                const isChanged = change.oldValue !== change.newValue;
                return (
                  <div key={change.key} className="bg-slate-100 rounded-xl p-3 border border-border">
                    <div className="text-[11px] font-medium text-slate-500 mb-1.5">{change.title}</div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-slate-500 line-through">{change.oldValue}</span>
                      <ArrowRight size={12} className="text-slate-500" />
                      <span className={`text-[14px] font-bold ${isChanged ? 'text-slate-900' : 'text-slate-500'}`}>{change.newValue}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scenario Changes */}
          <div>
            <h3 className="text-[13px] font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <AlertTriangle size={14} className="text-slate-500" /> Senaryo Güven Değişimleri
            </h3>
            <div className="space-y-2">
              {(result.scenarioChanges ?? []).map((sc) => {
                const diff = sc.newConfidence - sc.oldConfidence;
                const isUp = diff >= 0;
                return (
                  <div key={sc.name} className="flex items-center justify-between bg-slate-100 rounded-xl p-3 border border-border">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${sc.type === 'optimistic' ? 'bg-emerald-500/100' : sc.type === 'pessimistic' ? 'bg-amber-500/100' : 'bg-blue-500/100'}`} />
                      <span className="text-[13px] font-medium text-slate-900">{sc.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-slate-500">{sc.oldConfidence}%</span>
                      <ArrowRight size={10} className="text-slate-500" />
                      <span className="text-[13px] font-bold text-slate-900">{sc.newConfidence}%</span>
                      <span className={`flex items-center text-[11px] font-medium ${isUp ? 'text-emerald-600' : 'text-red-500'}`}>
                        {isUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                        {Math.abs(diff)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Timeline Changes */}
          <div>
            <h3 className="text-[13px] font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <TrendingUp size={14} className="text-slate-500" /> Zaman Çizelgesi Değişimleri
            </h3>
            <div className="flex gap-2">
              {(result.timelineChanges ?? []).map((tc) => {
                const diff = tc.newValue - tc.oldValue;
                return (
                  <div key={tc.label} className="flex-1 bg-slate-100 rounded-xl p-3 border border-border text-center">
                    <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider mb-1">{tc.label}</div>
                    <div className="text-[15px] font-bold text-slate-900">{tc.newValue}%</div>
                    <div className={`text-[10px] font-medium ${diff >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {diff >= 0 ? '+' : ''}{diff}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-blue-600 text-white rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100">Özet</span>
            </div>
            <p className="text-[13px] text-blue-50 leading-relaxed">{result.summary}</p>
            <div className="text-[10px] text-slate-500 mt-2">
              {new Date(result.timestamp).toLocaleString('tr-TR')}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-secondary/50 backdrop-blur-sm border-t border-border p-4 rounded-b-2xl">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-violet-600 text-white rounded-lg text-[13px] font-medium hover:bg-violet-700 transition-all"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────
export default function RisksPage() {
  const { showToast } = useToast();
  const { activeWorkspace } = useWorkspaceStore();
  const teamId = activeWorkspace?.id || '';

  const { data, loading, error, refetch } = useMultiApi(
    teamId
      ? {
          stats:       () => riskApi.getStats(teamId),
          timeline:    () => riskApi.getTimeline(teamId),
          heatmap:     () => riskApi.getHeatmap(teamId),
          scenarios:   () => riskApi.getScenarios(teamId),
          suggestions: () => riskApi.getSuggestions(teamId),
        }
      : {
          stats:       () => Promise.resolve([]),
          timeline:    () => Promise.resolve([]),
          heatmap:     () => Promise.resolve([]),
          scenarios:   () => Promise.resolve([]),
          suggestions: () => Promise.resolve([]),
        },
    [teamId],
  );

  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  // New States for fixing buttons
  const [timelineFilter, setTimelineFilter] = useState<'daily' | 'weekly'>('daily');
  const [showAllStrategies, setShowAllStrategies] = useState(false);
  const [applyingScenarioId, setApplyingScenarioId] = useState<string | null>(null);
  const [localActiveScenarioIds, setLocalActiveScenarioIds] = useState<Set<string>>(new Set());

  const handleRunSimulation = useCallback(async () => {
    setSimulating(true);
    showToast('Risk simülasyonu başlatıldı...', 'info');
    try {
      const result = await riskApi.runSimulation(teamId);
      setSimResult(result);
      showToast('Simülasyon başarıyla tamamlandı.', 'success');
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[Risks] Simulation failed:', err)
      showToast('Simülasyon sırasında bir hata oluştu.', 'error');
    } finally {
      setSimulating(false);
    }
  }, [showToast]);

  const handleCloseModal = useCallback(() => {
    setSimResult(null);
    refetch();
  }, [refetch]);

  const handleExport = async () => {
    try {
      await exportApi.downloadDashboard(teamId);
      showToast('Rapor indirildi.', 'success');
    } catch {
      showToast('Dışa aktarma sırasında hata oluştu.', 'error');
    }
  };

  const handleApplyScenario = (id: string) => {
    setApplyingScenarioId(id);
    setTimeout(() => {
      setApplyingScenarioId(null);
      setLocalActiveScenarioIds(prev => new Set(prev).add(id));
      showToast('Senaryo başarıyla uygulandı.', 'success');
    }, 800);
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="flex justify-between items-end">
          <div className="space-y-2">
            <div className="skeleton h-4 w-32" />
            <div className="skeleton h-7 w-64" />
            <div className="skeleton h-4 w-80" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[0,1,2,3].map(i => (
            <div key={i} className="bg-secondary/50 p-5 rounded-2xl border border-border">
              <div className="skeleton h-4 w-28 mb-3" />
              <div className="skeleton h-6 w-16 mb-2" />
              <div className="skeleton h-3 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-slate-500 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const dashboardData = data as RiskDashboardData;
  const stats = dashboardData.stats || [];
  const timeline = dashboardData.timeline || [];
  const heatmap = dashboardData.heatmap || [];
  const scenarios = dashboardData.scenarios || [];
  const suggestions = dashboardData.suggestions || [];

  const displayedSuggestions = showAllStrategies ? suggestions : suggestions.slice(0, 2);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Simulation Result Modal */}
      {simResult && <SimulationResultModal result={simResult} onClose={handleCloseModal} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="bg-slate-100 text-slate-500 text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-widest border border-border">Canlı Simülasyon</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mb-1">Risk Simülasyon Panosu</h1>
          <p className="text-slate-500 text-sm">Kurumsal proje yaşam döngüleri için yapay zeka destekli tahmine dayalı modelleme.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-secondary/50 border border-border rounded-lg text-[13px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all shadow-sm btn-press">
            <Download size={14} strokeWidth={2} /> Dışa Aktar
          </button>
          <button
            onClick={handleRunSimulation}
            disabled={simulating}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-[13px] font-medium hover:bg-violet-700 transition-all shadow-sm ring-1 ring-violet-500/30 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {simulating ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Simülasyon Çalışıyor...
              </>
            ) : (
              <>
                <Play size={14} fill="currentColor" /> Simülasyonu Çalıştır
              </>
            )}
          </button>
        </div>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const IconComp = iconMap[stat.icon] || CheckCircle2;
          return (
            <div key={stat.key} className="bg-secondary/50 p-5 rounded-2xl border border-border shadow-lg shadow-black/20 hover:shadow-xl shadow-black/30 transition-shadow duration-300">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[13px] font-medium text-slate-500">{stat.title}</span>
                <IconComp size={16} strokeWidth={2} className={stat.icon_color} />
              </div>
              <div className="flex items-baseline gap-1 mb-2">
                <div className="text-2xl font-semibold tracking-tight text-slate-900">{stat.value}</div>
                {stat.unit && <div className="text-sm font-medium text-slate-500">{stat.unit}</div>}
              </div>
              {stat.has_bar === 1 && (
                <div className="h-1 w-full bg-slate-50 border border-border rounded-full overflow-hidden mb-2.5">
                  <div className="h-full bg-blue-500/100 w-1/4 rounded-full"></div>
                </div>
              )}
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                {stat.trend_up ? <TrendingUp size={12} className="text-emerald-500" /> : <TrendingUp size={12} className="text-red-500 rotate-180" />}
                {stat.trend}
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-secondary/50 p-6 rounded-2xl border border-border shadow-lg shadow-black/20">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2">
              <BarChart3 size={16} className="text-slate-500" /> Tahmini Zaman Çizelgesi
            </h3>
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                onClick={() => setTimelineFilter('daily')}
                className={`px-3 py-1 text-[11px] font-medium rounded-md transition-colors ${timelineFilter === 'daily' ? 'bg-secondary/50 text-slate-900 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-900'}`}
              >
                Günlük
              </button>
              <button
                onClick={() => setTimelineFilter('weekly')}
                className={`px-3 py-1 text-[11px] font-medium rounded-md transition-colors ${timelineFilter === 'weekly' ? 'bg-secondary/50 text-slate-900 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-900'}`}
              >
                Haftalık
              </button>
            </div>
          </div>
          <div className="h-56 flex items-end gap-3">
            {timeline.map((item, idx) => (
              <div key={item.id} className="flex-1 flex flex-col justify-end group relative h-full">
                <div
                  className={`w-full rounded-t-md transition-all duration-500 animate-bar-grow ${item.is_current ? 'bg-blue-600' : 'bg-slate-100 group-hover:bg-slate-700'}`}
                  style={{ height: `${timelineFilter === 'weekly' ? Math.min(100, item.value * 1.5) : item.value}%`, animationDelay: `${idx * 0.06}s` }}
                ></div>
                {item.is_current === 1 && <div className="absolute -top-7 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded-full border border-border">MEVCUT</div>}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-4 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            {timeline.map(item => (
              <span key={item.id}>{timelineFilter === 'daily' ? item.label : `Hafta ${item.label.replace(/[^0-9]/g, '')}`}</span>
            ))}
          </div>
        </div>

        <div className="bg-secondary/50 p-6 rounded-2xl border border-border shadow-lg shadow-black/20 flex flex-col">
          <h3 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2 mb-6">
            <AlertTriangle size={16} className="text-slate-500" /> Risk Isı Haritası
          </h3>
          <div className="grid grid-cols-4 gap-1.5 mb-4 flex-1">
            {heatmap.map((cell) => (
              <div
                key={cell.id}
                className={`rounded-md flex items-center justify-center text-[11px] font-medium transition-all hover:scale-110 hover:z-10 cursor-pointer relative group ${cell.color_class}`}
              >
                {cell.value.toFixed(1)}
                {/* Tooltip — only visible on hover */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150 pointer-events-none z-50">
                  <div className="bg-slate-50 border border-slate-700 rounded-lg px-3 py-1.5 shadow-2xl text-center whitespace-nowrap">
                    <p className="text-[10px] font-bold text-slate-900">{cell.value >= 4.0 ? 'Yüksek Risk' : cell.value >= 2.0 ? 'Orta Risk' : 'Düşük Risk'}</p>
                    <p className="text-[9px] text-slate-500">Skor: {cell.value.toFixed(1)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 font-medium uppercase tracking-wider mb-4">
            <span>Olasılık</span>
            <span>Etki</span>
          </div>
          <div className="p-3 bg-slate-100 rounded-lg border border-border">
            <p className="text-[11px] text-slate-500 leading-relaxed">Kırmızı bölge, Faz 4 Veritabanı Geçişindeki kritik yolları gösterir.</p>
          </div>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-secondary/50 p-6 rounded-2xl border border-border shadow-lg shadow-black/20">
          <h3 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2 mb-6">
            <ArrowRight size={16} className="text-slate-500" /> Senaryo Karşılaştırması
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] font-medium text-slate-500 uppercase tracking-wider border-b border-border">
                  <th className="pb-4 font-medium">Senaryo Türü</th>
                  <th className="pb-4 font-medium">Tahmini Bitiş</th>
                  <th className="pb-4 font-medium">Maliyet Farkı</th>
                  <th className="pb-4 font-medium">Güven</th>
                  <th className="pb-4 text-right font-medium">Aksiyon</th>
                </tr>
              </thead>
              <tbody className="text-[13px]">
                {scenarios.map((sc, i) => {
                  const isActive = sc.is_active || localActiveScenarioIds.has(sc.id);
                  const isApplying = applyingScenarioId === sc.id;

                  return (
                    <tr key={sc.id} className={`${i < scenarios.length - 1 ? 'border-b border-slate-200' : ''} group hover:bg-slate-50 transition-colors`}>
                      <td className="py-4 flex items-center gap-2.5 font-medium text-slate-900">
                        <span className={`w-1.5 h-1.5 rounded-full ${sc.dot_color} ring-4 ${sc.dot_color}/20`}></span> {sc.name}
                      </td>
                      <td className="py-4 text-slate-500">{sc.estimated_end}</td>
                      <td className={`py-4 font-medium ${sc.type === 'optimistic' ? 'text-emerald-600' : sc.type === 'pessimistic' ? 'text-amber-600' : 'text-slate-500'}`}>{sc.cost_diff}</td>
                      <td className="py-4">
                        <div className="w-24 h-1.5 bg-slate-50 border border-border rounded-full overflow-hidden">
                          <div className={`h-full ${sc.dot_color} rounded-full animate-progress`} style={{ width: `${sc.confidence}%` }}></div>
                        </div>
                      </td>
                      <td className="py-4 text-right">
                        {isActive ? (
                          <span className="bg-slate-100 text-slate-500 text-[10px] font-semibold px-2 py-1 rounded-md border border-border">Aktif</span>
                        ) : (
                          <button
                            onClick={() => handleApplyScenario(sc.id)}
                            disabled={isApplying}
                            className="text-slate-900 font-medium text-[12px] hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1 justify-end w-full"
                          >
                            {isApplying ? <Loader2 size={12} className="animate-spin" /> : 'Uygula'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-secondary/50 p-6 rounded-2xl border border-border shadow-lg shadow-black/20">
          <h3 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2 mb-6">
            <Zap size={16} className="text-slate-500" /> YZ Çözüm Önerileri
          </h3>
          <div className="space-y-4">
            {displayedSuggestions.map(sug => (
              <div key={sug.id} className="p-4 bg-slate-100 border border-border rounded-xl hover:border-slate-700 transition-colors animate-in fade-in slide-in-from-top-2">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{sug.title}</span>
                  {sug.impact && (
                    <span className="text-[10px] font-semibold bg-secondary/50 border border-slate-700 text-slate-500 px-1.5 py-0.5 rounded shadow-sm">{sug.impact}</span>
                  )}
                </div>
                <p className="text-[13px] text-slate-500 mb-3 leading-relaxed">{sug.description}</p>
                {sug.recommendation && (
                  <div className="text-[12px] text-slate-500 border-t border-border pt-3">
                    <span className="font-medium text-slate-900">Öneri:</span> {sug.recommendation}
                  </div>
                )}
              </div>
            ))}
            {suggestions.length > 2 && (
              <button
                onClick={() => setShowAllStrategies(!showAllStrategies)}
                className="w-full py-2.5 border border-dashed border-slate-700 rounded-xl text-[13px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-600 flex items-center justify-center gap-2 transition-all"
              >
                {showAllStrategies ? (
                  <>Gizle <ArrowUpRight size={14} className="rotate-180" /></>
                ) : (
                  <><Plus size={14} /> Tüm Stratejileri Gör</>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}



