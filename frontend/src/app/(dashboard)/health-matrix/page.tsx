'use client'
import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Heart, AlertTriangle, DollarSign, Rocket, BrainCircuit, TrendingUp, Zap, Loader2, X, Activity, type LucideIcon } from 'lucide-react';
import { healthApi, dashboardApi } from '@/lib/api';
import HealthReportModal from '@/components/shared/HealthReportModal';
import { useWorkspaceStore } from '@/stores/workspace-store';

const iconMap: Record<string, LucideIcon> = {
  Heart, AlertTriangle, DollarSign, Rocket, BrainCircuit, Zap,
};

interface HealthStat {
  key: string;
  title: string;
  value: string | number;
  sub_text: string;
  trend: string;
  icon: string;
  is_alert?: boolean;
}

interface HealthDepartment {
  name: string;
  score: number;
  bar_color: string;
  member_count?: number;
  health_status?: string;
}

interface HealthBottleneckNode {
  id: string;
  name: string;
  column_id?: string;
  column_title?: string;
  task_count: number;
  status: string;
  is_center: boolean;
  delay?: string | number;
  is_critical?: boolean;
}

interface HealthROIItem {
  id: string;
  name: string;
  icon: string;
  workspace?: string;
  health_color?: string;
  dev_cost: string | number;
  adoption_rate: string | number;
  revenue_impact: string | number;
  health_status: string;
  period_days?: number;
}

interface AIInsight {
  health_score?: number;
  risk_level?: 'low' | 'medium' | 'high' | 'critical' | string;
  summary?: string;
  description?: string;
  insights?: string[];
  recommendations?: string[];
  [key: string]: unknown;
}

interface AllDepartmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  departments: Array<{ name: string; score: number; bar_color: string }>;
}

// ─── Modal Component for All Departments ─────────────────────────
function AllDepartmentsModal({ isOpen, onClose, departments }: AllDepartmentsModalProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-200">
        <div className="px-5 py-4 border-b border-border flex justify-between items-center bg-slate-50 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Activity size={18} className="text-emerald-500" /> Tüm Departmanlar
          </h2>
          <button onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto space-y-5 custom-scrollbar">
          {departments.map(dept => (
            <div key={dept.name} className="group">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[13px] font-medium text-slate-600 dark:text-slate-400">{dept.name}</span>
                <span className="text-[12px] font-semibold text-slate-900 dark:text-slate-100">{dept.score}/100</span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-700 border border-border rounded-full overflow-hidden">
                <div className={`h-full ${dept.bar_color} transition-all duration-500`} style={{ width: `${dept.score}%` }}></div>
              </div>
            </div>
          ))}
        </div>
        <div className="p-4 border-t border-border bg-slate-50 dark:bg-slate-900 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-[13px] font-medium rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors shadow-sm">
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

export default function HealthMatrixPage() {
  const { activeWorkspace } = useWorkspaceStore();
  const teamId = activeWorkspace?.id ?? '';

  const [reportOpen, setReportOpen] = useState(false);
  const [showAllDepts, setShowAllDepts] = useState(false);
  const [roiFilter, setRoiFilter] = useState('30');

  const [stats, setStats] = useState<HealthStat[]>([]);
  const [departments, setDepartments] = useState<HealthDepartment[]>([]);
  const [roiItems, setRoiItems] = useState<HealthROIItem[]>([]);
  const [mapNodes, setMapNodes] = useState<HealthBottleneckNode[]>([]);
  const [aiInsight, setAiInsight] = useState<AIInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCancelledRef = useRef(false);

  useEffect(() => {
    if (!teamId) return;
    loadCancelledRef.current = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [statsData, deptsData, roiData, bottleneckData, summaryData] = await Promise.all([
          healthApi.stats(teamId),
          healthApi.departments(teamId),
          healthApi.roi(teamId),
          healthApi.bottleneckMap(teamId),
          dashboardApi.summary(teamId),
        ]);
        if (loadCancelledRef.current) return;
        setStats(statsData || []);
        setDepartments(deptsData || []);
        setRoiItems(roiData || []);
        setMapNodes(bottleneckData || []);
        setSummary(summaryData || null);
      } catch (err: any) {
        if (loadCancelledRef.current) return;
        setError(err?.message || 'Veriler yüklenirken hata oluştu');
      } finally {
        if (!loadCancelledRef.current) setLoading(false);
      }
    };
    load();

    // Load AI insight separately (slower, LLM call)
    const loadAI = async () => {
      if (!teamId) return;
      setAiLoading(true);
      try {
        const aiData = await healthApi.aiInsight(teamId);
        if (loadCancelledRef.current) return;
        setAiInsight(aiData || null);
      } catch {
        // Silently fail, show placeholder
      } finally {
        if (!loadCancelledRef.current) setAiLoading(false);
      }
    };
    loadAI();

    return () => { loadCancelledRef.current = true; };
  }, [teamId]);

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="flex justify-between items-end">
          <div className="flex items-center gap-3">
            <div className="skeleton h-7 w-48" />
            <div className="skeleton h-5 w-32 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="bg-secondary/50 p-5 rounded-2xl border border-border">
              <div className="skeleton h-8 w-8 rounded-lg mb-4" />
              <div className="skeleton h-3 w-24 mb-2" />
              <div className="skeleton h-6 w-16" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-secondary/50 p-6 rounded-2xl border border-border">
            <div className="skeleton h-5 w-32 mb-8" />
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="mb-5">
                <div className="skeleton h-3 w-full mb-2" />
                <div className="skeleton h-1.5 w-full" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-2 bg-slate-50 dark:bg-slate-900 p-6 rounded-2xl border border-border">
            <div className="skeleton h-5 w-48 mb-6" />
            <div className="skeleton h-48 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-slate-400 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const centerNode = mapNodes.find((n) => n.is_center);
  const edgeNodes = mapNodes.filter((n) => !n.is_center);

  // Filter ROI items based on selection (mock filtering by hiding some items if 30 days is selected)
  const filteredRoi = roiFilter === '30' ? roiItems.slice(0, 3) : roiItems;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Sağlık Matrisi</h1>
          <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-emerald-200/60 uppercase tracking-widest">Operasyonel: Yüksek</span>
        </div>
        <div className="flex gap-3">
          <button onClick={() => setReportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-[13px] font-medium hover:bg-violet-700 transition-all shadow-sm ring-1 ring-violet-500/30">
            Rapor Oluştur
          </button>
        </div>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const IconComp = iconMap[stat.icon] || Heart;
          return (
            <motion.div
              key={`health-stat-${idx}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.08 }}
              className="bg-secondary/50 p-5 rounded-2xl border border-border shadow-lg shadow-black/20 card-hover cursor-default"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="bg-slate-100 dark:bg-slate-700 p-2 rounded-lg border border-border"><IconComp size={16} className="text-slate-600 dark:text-slate-400" strokeWidth={2} /></div>
                <span className={`text-[11px] font-semibold flex items-center gap-1 ${stat.is_alert ? 'text-amber-500' : 'text-emerald-500'}`}>
                  <TrendingUp size={12} /> {stat.trend}
                </span>
              </div>
              <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-1">{stat.title}</p>
              <div className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">{stat.value}<span className="text-sm text-slate-500 dark:text-slate-400 font-medium ml-0.5">{stat.sub_text}</span></div>
            </motion.div>
          );
        })}
      </div>

      {/* Middle Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-secondary/50 p-6 rounded-2xl border border-border shadow-lg shadow-black/20 flex flex-col">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">Departman Nabzı</h3>
            <button onClick={() => setShowAllDepts(true)} className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors">Tümünü Gör</button>
          </div>

          <div className="space-y-5 flex-1">
            {departments.slice(0, 4).map((dept) => (
              <div key={dept.name} className="group">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[13px] font-medium text-slate-600 dark:text-slate-400">{dept.name}</span>
                  <span className="text-[12px] font-semibold text-slate-900 dark:text-slate-100">{dept.score}/100</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-700 border border-border rounded-full overflow-hidden">
                  <div className={`h-full ${dept.bar_color} transition-all duration-500 group-hover:opacity-80`} style={{ width: `${dept.score}%` }}></div>
                </div>
              </div>
            ))}
          </div>

          {/* AI Insight — Full Structured Card */}
          <div className="mt-6 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                <BrainCircuit size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">YZ Analizi</span>
              </div>
              {aiInsight?.health_score !== undefined && (
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${aiInsight.risk_level === 'critical' ? 'bg-red-50 text-red-600 border-red-200' :
                    aiInsight.risk_level === 'high' ? 'bg-orange-50 text-orange-600 border-orange-200' :
                      aiInsight.risk_level === 'medium' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                        'bg-emerald-50 text-emerald-600 border-emerald-200'
                  }`}>
                  Skor: {aiInsight.health_score}/100
                </span>
              )}
            </div>

            {aiLoading ? (
              <div className="flex items-center gap-2 py-2">
                <Loader2 size={14} className="animate-spin text-blue-500" />
                <span className="text-[12px] text-blue-600 dark:text-blue-400">YZ analizi yapılıyor...</span>
              </div>
            ) : aiInsight ? (
              <div className="space-y-3">
                <p className="text-[12px] text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                  {aiInsight.summary || aiInsight.description}
                </p>
                {aiInsight.insights && aiInsight.insights.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Tespitler</p>
                    <ul className="space-y-1">
                      {aiInsight.insights.map((insight: string, i: number) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                          <span className="mt-1 w-1 h-1 rounded-full bg-blue-400 shrink-0" />
                          {insight}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiInsight.recommendations && aiInsight.recommendations.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Öneriler</p>
                    <ul className="space-y-1">
                      {aiInsight.recommendations.map((rec: string, i: number) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11px] text-blue-700 dark:text-blue-300">
                          <span className="mt-0.5 text-blue-400">→</span>
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[12px] text-slate-500 dark:text-slate-400">Yeterli veri bulunamadı.</p>
            )}

            <button
              onClick={async () => {
                setAiLoading(true);
                try { const d = await healthApi.aiInsight(teamId); setAiInsight(d); } catch { }
                finally { setAiLoading(false); }
              }}
              disabled={aiLoading}
              className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50 transition-colors"
            >
              {aiLoading ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}
              Analizi Yenile
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 bg-slate-50 dark:bg-slate-900 p-6 rounded-2xl border border-border shadow-lg shadow-black/20 relative overflow-hidden flex flex-col">
          <div className="flex justify-between items-start mb-6 relative z-10">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">Darboğaz Haritası</h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">Kanban kolonlarındaki görev yoğunluğu</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium">
              <span className="flex items-center gap-1 text-emerald-600"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Sağlıklı</span>
              <span className="flex items-center gap-1 text-amber-600"><span className="w-2 h-2 rounded-full bg-amber-400" /> Uyarı</span>
              <span className="flex items-center gap-1 text-red-600"><span className="w-2 h-2 rounded-full bg-red-500" /> Kritik</span>
            </div>
          </div>

          {mapNodes.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-[13px] text-slate-400 dark:text-slate-500">Henüz kolon verisi bulunamadı.</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-3 min-h-[200px]">
              {mapNodes.map((node) => {
                const statusConfig = {
                  healthy: { bar: 'bg-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20', border: 'border-emerald-200 dark:border-emerald-800', label: 'Sağlıklı' },
                  warning: { bar: 'bg-amber-400', text: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-amber-200 dark:border-amber-800', label: 'Uyarı' },
                  critical: { bar: 'bg-red-500', text: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20', border: 'border-red-200 dark:border-red-800', label: 'Kritik' },
                  empty: { bar: 'bg-slate-300', text: 'text-slate-400', bg: 'bg-slate-50 dark:bg-slate-800', border: 'border-slate-200 dark:border-slate-700', label: 'Boş' },
                };
                const cfg = statusConfig[node.status as keyof typeof statusConfig] || statusConfig.empty;
                const maxCount = Math.max(...mapNodes.map((n) => n.task_count), 1);
                const pct = Math.round((node.task_count / maxCount) * 100);

                return (
                  <div key={node.column_id ?? node.id} className={`flex items-center gap-4 p-3 rounded-xl border ${cfg.bg} ${cfg.border} transition-all`}>
                    <div className="w-28 shrink-0">
                      <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-200 truncate">{node.column_title ?? node.name}</p>
                      <span className={`text-[10px] font-bold ${cfg.text}`}>{cfg.label}</span>
                    </div>
                    <div className="flex-1">
                      <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full ${cfg.bar} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="w-10 text-right shrink-0">
                      <span className={`text-[13px] font-bold ${cfg.text}`}>{node.task_count}</span>
                      <p className="text-[9px] text-slate-400">görev</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section */}
      <div className="bg-secondary/50 p-6 rounded-2xl border border-border shadow-lg shadow-black/20">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">ROI & Etki İzleyici</h3>
          <select
            value={roiFilter}
            onChange={(e) => setRoiFilter(e.target.value)}
            className="bg-secondary/50 border border-border text-[12px] font-medium text-slate-600 dark:text-slate-400 rounded-lg px-3 py-1.5 outline-none hover:border-slate-600 transition-colors shadow-sm"
          >
            <option value="30">Son 30 Gün</option>
            <option value="90">Son 90 Gün</option>
            <option value="180">Son 6 Ay</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-border">
                <th className="pb-4 font-medium">Özellik Sürümü</th>
                <th className="pb-4 font-medium">Çalışma Alanı</th>
                <th className="pb-4 font-medium">Geliştirme Maliyeti</th>
                <th className="pb-4 font-medium">Benimsenme Oranı</th>
                <th className="pb-4 font-medium">Gelir Etkisi</th>
                <th className="pb-4 text-right font-medium">Sağlık Durumu</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              {filteredRoi.map((item, i) => {
                const IconComp = iconMap[item.icon] || BrainCircuit;
                const colorMap = {
                  emerald: { text: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-200/60', dot: 'bg-emerald-500/100' },
                  blue: { text: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-200/60', dot: 'bg-blue-500/100' },
                };
                const colorKey = item.health_color ?? 'emerald';
                const colors = (colorMap as Record<string, typeof colorMap.emerald>)[colorKey] ?? colorMap.emerald;
                return (
                  <tr key={item.id} className={`${i < filteredRoi.length - 1 ? 'border-b border-slate-200 dark:border-slate-700' : ''} group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors`}>
                    <td className="py-4 flex items-center gap-3 font-semibold text-slate-900 dark:text-slate-100">
                      <div className="bg-slate-100 dark:bg-slate-700 p-1.5 rounded-md text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-600"><IconComp size={14} /></div>
                      {item.name}
                    </td>
                    <td className="py-4 text-slate-500 dark:text-slate-400">{item.workspace}</td>
                    <td className="py-4 font-medium text-slate-600 dark:text-slate-300">{item.dev_cost}</td>
                    <td className="py-4 text-emerald-600 font-semibold">{item.adoption_rate}</td>
                    <td className="py-4 text-emerald-600 font-semibold">{item.revenue_impact}</td>
                    <td className="py-4 text-right">
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${colors.text} ${colors.bg} border ${colors.border} px-2.5 py-1 rounded-full`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`}></span> {item.health_status}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filteredRoi.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400 text-sm">Bu tarih aralığında veri bulunamadı.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <HealthReportModal isOpen={reportOpen} onClose={() => setReportOpen(false)} teamId={teamId} />
      <AllDepartmentsModal isOpen={showAllDepts} onClose={() => setShowAllDepts(false)} departments={departments} />
    </div>
  );
}
