import React, { useState, useCallback } from 'react';
import { Download, Play, CheckCircle2, Zap, AlertTriangle, Heart, ArrowRight, Plus, TrendingUp, BarChart3, Loader2, X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useMultiApi } from '../hooks/useApi';
import { riskApi, type RiskStat, type RiskTimeline, type RiskHeatmap, type RiskScenario, type AiSuggestion, type SimulationResult } from '../lib/api';

const iconMap: Record<string, React.ElementType> = {
  CheckCircle2, Zap, AlertTriangle, Heart,
};

// ─── Simulation Result Modal ────────────────────────────────────
function SimulationResultModal({ result, onClose }: { result: SimulationResult; onClose: () => void }) {
  const riskLevelColor = (level: string) => {
    if (['Çok Düşük', 'Düşük'].includes(level)) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (level === 'Orta') return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200" />

      {/* Modal */}
      <div
        className="relative bg-white rounded-2xl shadow-2xl border border-zinc-200/80 w-full max-w-xl max-h-[85vh] overflow-y-auto animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-zinc-100 p-5 flex items-center justify-between rounded-t-2xl z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Simülasyon Tamamlandı</span>
            </div>
            <h2 className="text-lg font-semibold text-zinc-900">Risk Analiz Sonuçları</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-100 rounded-lg transition-colors"
          >
            <X size={18} className="text-zinc-400" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Risk Level Badge */}
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-zinc-500">Genel Risk Seviyesi</span>
            <span className={`text-sm font-bold px-3 py-1.5 rounded-lg border ${riskLevelColor(result.riskLevel)}`}>
              {result.riskLevel}
            </span>
          </div>

          {/* Stat Changes */}
          <div>
            <h3 className="text-[13px] font-semibold text-zinc-900 mb-3 flex items-center gap-2">
              <BarChart3 size={14} className="text-zinc-400" /> Metrik Değişimleri
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {result.statChanges.map((change) => {
                const isChanged = change.oldValue !== change.newValue;
                return (
                  <div key={change.key} className="bg-zinc-50 rounded-xl p-3 border border-zinc-100">
                    <div className="text-[11px] font-medium text-zinc-400 mb-1.5">{change.title}</div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-zinc-400 line-through">{change.oldValue}</span>
                      <ArrowRight size={12} className="text-zinc-300" />
                      <span className={`text-[14px] font-bold ${isChanged ? 'text-zinc-900' : 'text-zinc-500'}`}>{change.newValue}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scenario Changes */}
          <div>
            <h3 className="text-[13px] font-semibold text-zinc-900 mb-3 flex items-center gap-2">
              <AlertTriangle size={14} className="text-zinc-400" /> Senaryo Güven Değişimleri
            </h3>
            <div className="space-y-2">
              {result.scenarioChanges.map((sc) => {
                const diff = sc.newConfidence - sc.oldConfidence;
                const isUp = diff >= 0;
                return (
                  <div key={sc.name} className="flex items-center justify-between bg-zinc-50 rounded-xl p-3 border border-zinc-100">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${sc.type === 'optimistic' ? 'bg-emerald-500' : sc.type === 'pessimistic' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                      <span className="text-[13px] font-medium text-zinc-900">{sc.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-zinc-400">{sc.oldConfidence}%</span>
                      <ArrowRight size={10} className="text-zinc-300" />
                      <span className="text-[13px] font-bold text-zinc-900">{sc.newConfidence}%</span>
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
            <h3 className="text-[13px] font-semibold text-zinc-900 mb-3 flex items-center gap-2">
              <TrendingUp size={14} className="text-zinc-400" /> Zaman Çizelgesi Değişimleri
            </h3>
            <div className="flex gap-2">
              {result.timelineChanges.map((tc) => {
                const diff = tc.newValue - tc.oldValue;
                return (
                  <div key={tc.label} className="flex-1 bg-zinc-50 rounded-xl p-3 border border-zinc-100 text-center">
                    <div className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider mb-1">{tc.label}</div>
                    <div className="text-[15px] font-bold text-zinc-900">{tc.newValue}%</div>
                    <div className={`text-[10px] font-medium ${diff >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                      {diff >= 0 ? '+' : ''}{diff}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-zinc-900 text-white rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Özet</span>
            </div>
            <p className="text-[13px] text-zinc-300 leading-relaxed">{result.summary}</p>
            <div className="text-[10px] text-zinc-500 mt-2">
              {new Date(result.timestamp).toLocaleString('tr-TR')}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white/95 backdrop-blur-sm border-t border-zinc-100 p-4 rounded-b-2xl">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-zinc-900 text-white rounded-lg text-[13px] font-medium hover:bg-zinc-800 transition-all"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────
export default function RiskDashboard() {
  const { data, loading, error, refetch } = useMultiApi({
    stats: riskApi.getStats,
    timeline: riskApi.getTimeline,
    heatmap: riskApi.getHeatmap,
    scenarios: riskApi.getScenarios,
    suggestions: riskApi.getSuggestions,
  });

  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);

  // New States for fixing buttons
  const [timelineFilter, setTimelineFilter] = useState<'daily' | 'weekly'>('daily');
  const [showAllStrategies, setShowAllStrategies] = useState(false);
  const [applyingScenarioId, setApplyingScenarioId] = useState<number | null>(null);
  const [localActiveScenarioIds, setLocalActiveScenarioIds] = useState<Set<number>>(new Set());

  const handleRunSimulation = useCallback(async () => {
    setSimulating(true);
    try {
      const result = await riskApi.runSimulation();
      setSimResult(result);
    } catch (err) {
      console.error('Simulation failed:', err);
    } finally {
      setSimulating(false);
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    setSimResult(null);
    refetch();
  }, [refetch]);

  const handleExport = () => {
    const stats: RiskStat[] = data.stats || [];
    const scenarios: RiskScenario[] = data.scenarios || [];

    const content = `TEAMAI HUB - RİSK SİMÜLASYON RAPORU\n\nMETRİKLER:\n${stats.map(s => `- ${s.title}: ${s.value} ${s.unit}`).join('\n')}\n\nSENARYOLAR:\n${scenarios.map(s => `- ${s.name} (Güven: ${s.confidence}%): ${s.cost_diff}`).join('\n')}\n\nTarih: ${new Date().toLocaleString('tr-TR')}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'risk-raporu.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyScenario = (id: number) => {
    setApplyingScenarioId(id);
    setTimeout(() => {
      setApplyingScenarioId(null);
      setLocalActiveScenarioIds(prev => new Set(prev).add(id));
    }, 800);
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="animate-spin text-zinc-400" size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-zinc-500 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-zinc-400 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const stats: RiskStat[] = data.stats || [];
  const timeline: RiskTimeline[] = data.timeline || [];
  const heatmap: RiskHeatmap[] = data.heatmap || [];
  const scenarios: RiskScenario[] = data.scenarios || [];
  const suggestions: AiSuggestion[] = data.suggestions || [];

  const displayedSuggestions = showAllStrategies ? suggestions : suggestions.slice(0, 2);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Simulation Result Modal */}
      {simResult && <SimulationResultModal result={simResult} onClose={handleCloseModal} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="bg-zinc-100 text-zinc-600 text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-widest border border-zinc-200/80">Canlı Simülasyon</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 mb-1">Risk Simülasyon Panosu</h1>
          <p className="text-zinc-500 text-sm">Kurumsal proje yaşam döngüleri için yapay zeka destekli tahmine dayalı modelleme.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200/80 rounded-lg text-[13px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-all shadow-sm">
            <Download size={14} strokeWidth={2} /> Dışa Aktar
          </button>
          <button
            onClick={handleRunSimulation}
            disabled={simulating}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-lg text-[13px] font-medium hover:bg-zinc-800 transition-all shadow-sm ring-1 ring-zinc-900/5 disabled:opacity-60 disabled:cursor-not-allowed"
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
            <div key={stat.key} className="bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] transition-shadow duration-300">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[13px] font-medium text-zinc-500">{stat.title}</span>
                <IconComp size={16} strokeWidth={2} className={stat.icon_color} />
              </div>
              <div className="flex items-baseline gap-1 mb-2">
                <div className="text-2xl font-semibold tracking-tight text-zinc-900">{stat.value}</div>
                {stat.unit && <div className="text-sm font-medium text-zinc-400">{stat.unit}</div>}
              </div>
              {stat.has_bar === 1 && (
                <div className="h-1 w-full bg-zinc-100 rounded-full overflow-hidden mb-2.5">
                  <div className="h-full bg-blue-500 w-1/4 rounded-full"></div>
                </div>
              )}
              <div className="text-[11px] font-medium text-zinc-500 flex items-center gap-1">
                {stat.trend_up ? <TrendingUp size={12} className="text-emerald-500" /> : <TrendingUp size={12} className="text-red-500 rotate-180" />}
                {stat.trend}
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-[15px] font-semibold text-zinc-900 flex items-center gap-2">
              <BarChart3 size={16} className="text-zinc-400" /> Tahmini Zaman Çizelgesi
            </h3>
            <div className="flex bg-zinc-100/80 p-0.5 rounded-lg border border-zinc-200/50">
              <button
                onClick={() => setTimelineFilter('daily')}
                className={`px-3 py-1 text-[11px] font-medium rounded-md transition-colors ${timelineFilter === 'daily' ? 'bg-white text-zinc-900 shadow-sm border border-zinc-200/50' : 'text-zinc-500 hover:text-zinc-900'}`}
              >
                Günlük
              </button>
              <button
                onClick={() => setTimelineFilter('weekly')}
                className={`px-3 py-1 text-[11px] font-medium rounded-md transition-colors ${timelineFilter === 'weekly' ? 'bg-white text-zinc-900 shadow-sm border border-zinc-200/50' : 'text-zinc-500 hover:text-zinc-900'}`}
              >
                Haftalık
              </button>
            </div>
          </div>
          <div className="h-56 flex items-end gap-3">
            {timeline.map((item) => (
              <div key={item.id} className="flex-1 flex flex-col justify-end group relative h-full">
                <div
                  className={`w-full rounded-t-md transition-all duration-500 ${item.is_current ? 'bg-zinc-900' : 'bg-zinc-100 group-hover:bg-zinc-200'}`}
                  style={{ height: `${timelineFilter === 'weekly' ? Math.min(100, item.value * 1.5) : item.value}%` }}
                ></div>
                {item.is_current === 1 && <div className="absolute -top-7 left-1/2 -translate-x-1/2 text-[10px] font-bold text-zinc-900 bg-zinc-100 px-2 py-1 rounded-full border border-zinc-200/80">MEVCUT</div>}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-4 text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
            {timeline.map(item => (
              <span key={item.id}>{timelineFilter === 'daily' ? item.label : `Hafta ${item.label.replace(/[^0-9]/g, '')}`}</span>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col">
          <h3 className="text-[15px] font-semibold text-zinc-900 flex items-center gap-2 mb-6">
            <AlertTriangle size={16} className="text-zinc-400" /> Risk Isı Haritası
          </h3>
          <div className="grid grid-cols-4 gap-1.5 mb-4 flex-1">
            {heatmap.map((cell) => (
              <div key={cell.id} className={`rounded-md flex items-center justify-center text-[11px] font-medium transition-transform hover:scale-105 cursor-pointer ${cell.color_class}`}>
                {cell.value.toFixed(1)}
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-zinc-400 font-medium uppercase tracking-wider mb-4">
            <span>Olasılık</span>
            <span>Etki</span>
          </div>
          <div className="p-3 bg-zinc-50 rounded-lg border border-zinc-100">
            <p className="text-[11px] text-zinc-500 leading-relaxed">Kırmızı bölge, Faz 4 Veritabanı Geçişindeki kritik yolları gösterir.</p>
          </div>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <h3 className="text-[15px] font-semibold text-zinc-900 flex items-center gap-2 mb-6">
            <ArrowRight size={16} className="text-zinc-400" /> Senaryo Karşılaştırması
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider border-b border-zinc-100">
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
                    <tr key={sc.id} className={`${i < scenarios.length - 1 ? 'border-b border-zinc-50' : ''} group hover:bg-zinc-50/50 transition-colors`}>
                      <td className="py-4 flex items-center gap-2.5 font-medium text-zinc-900">
                        <span className={`w-1.5 h-1.5 rounded-full ${sc.dot_color} ring-4 ${sc.dot_color}/20`}></span> {sc.name}
                      </td>
                      <td className="py-4 text-zinc-500">{sc.estimated_end}</td>
                      <td className={`py-4 font-medium ${sc.type === 'optimistic' ? 'text-emerald-600' : sc.type === 'pessimistic' ? 'text-amber-600' : 'text-zinc-400'}`}>{sc.cost_diff}</td>
                      <td className="py-4">
                        <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                          <div className={`h-full ${sc.dot_color} rounded-full`} style={{ width: `${sc.confidence}%` }}></div>
                        </div>
                      </td>
                      <td className="py-4 text-right">
                        {isActive ? (
                          <span className="bg-zinc-100 text-zinc-600 text-[10px] font-semibold px-2 py-1 rounded-md border border-zinc-200/80">Aktif</span>
                        ) : (
                          <button
                            onClick={() => handleApplyScenario(sc.id)}
                            disabled={isApplying}
                            className="text-zinc-900 font-medium text-[12px] hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1 justify-end w-full"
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

        <div className="bg-white p-6 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <h3 className="text-[15px] font-semibold text-zinc-900 flex items-center gap-2 mb-6">
            <Zap size={16} className="text-zinc-400" /> YZ Çözüm Önerileri
          </h3>
          <div className="space-y-4">
            {displayedSuggestions.map(sug => (
              <div key={sug.id} className="p-4 bg-zinc-50 border border-zinc-100 rounded-xl hover:border-zinc-200 transition-colors animate-in fade-in slide-in-from-top-2">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-[10px] font-bold text-zinc-900 uppercase tracking-wider">{sug.title}</span>
                  {sug.impact && (
                    <span className="text-[10px] font-semibold bg-white border border-zinc-200 text-zinc-600 px-1.5 py-0.5 rounded shadow-sm">{sug.impact}</span>
                  )}
                </div>
                <p className="text-[13px] text-zinc-600 mb-3 leading-relaxed">{sug.description}</p>
                {sug.recommendation && (
                  <div className="text-[12px] text-zinc-500 border-t border-zinc-200/80 pt-3">
                    <span className="font-medium text-zinc-900">Öneri:</span> {sug.recommendation}
                  </div>
                )}
              </div>
            ))}
            {suggestions.length > 2 && (
              <button
                onClick={() => setShowAllStrategies(!showAllStrategies)}
                className="w-full py-2.5 border border-dashed border-zinc-300 rounded-xl text-[13px] font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 hover:border-zinc-400 flex items-center justify-center gap-2 transition-all"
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



