'use client'
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Heart, AlertTriangle, DollarSign, Rocket, BrainCircuit, TrendingUp, Zap, Loader2, X, Activity } from 'lucide-react';
import { healthApi, dashboardApi } from '@/lib/api';
import HealthReportModal from '@/components/shared/HealthReportModal';
import { useWorkspaceStore } from '@/stores/workspace-store';

const iconMap = {
  Heart, AlertTriangle, DollarSign, Rocket, BrainCircuit, Zap,
};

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

  const [stats, setStats] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [roiItems, setRoiItems] = useState<any[]>([]);
  const [mapNodes, setMapNodes] = useState<any[]>([]);
  const [aiInsight, setAiInsight] = useState<any>({ description: '' });
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [statsData, deptsData, roiData, bottleneckData, aiData, summaryData] = await Promise.all([
          healthApi.stats(teamId),
          healthApi.departments(teamId),
          healthApi.roi(teamId),
          healthApi.bottleneckMap(teamId),
          healthApi.aiInsight(teamId),
          dashboardApi.summary(teamId),
        ]);
        setStats(statsData || []);
        setDepartments(deptsData || []);
        setRoiItems(roiData || []);
        setMapNodes(bottleneckData || []);
        setAiInsight(aiData || { description: '' });
        setSummary(summaryData || null);
      } catch (err: any) {
        setError(err?.message || 'Veriler yüklenirken hata oluştu');
      } finally {
        setLoading(false);
      }
    };
    load();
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
          {[0,1,2,3].map(i => (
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
            {[0,1,2,3].map(i => (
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

  const centerNode = mapNodes.find((n: any) => n.is_center);
  const edgeNodes = mapNodes.filter((n: any) => !n.is_center);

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
          <button onClick={() => setReportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-700 transition-all shadow-sm ring-1 ring-blue-500/30">
            Rapor Oluştur
          </button>
        </div>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {stats.map((stat: any, idx: number) => {
          const IconComp = (iconMap as any)[stat.icon] || Heart;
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
            {departments.slice(0, 4).map((dept: any) => (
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

          <div className="mt-8 p-4 bg-slate-100 dark:bg-slate-700 border border-border rounded-xl">
            <div className="flex items-center gap-2 mb-2 text-slate-900 dark:text-slate-100">
              <BrainCircuit size={14} />
              <span className="text-[10px] font-bold uppercase tracking-widest">YZ İçgörüleri</span>
            </div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {aiInsight.description}
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 bg-slate-50 dark:bg-slate-900 p-6 rounded-2xl border border-border shadow-lg shadow-black/20 relative overflow-hidden flex flex-col">
          <div className="flex justify-between items-start mb-6 relative z-10">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">Darboğaz Yayılım Haritası</h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">Departmanlar arası bağımlılıkları görselleştirme</p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500/100"></span> Kritik Yol
            </div>
          </div>

          <div className="relative flex-1 w-full flex items-center justify-center min-h-[250px]">
            {/* Lines */}
            <svg className="absolute inset-0 w-full h-full" style={{ zIndex: 0 }}>
              {edgeNodes.map((node: any) => (
                <line
                  key={node.id}
                  x1={`${node.position_pct_x}%`}
                  y1={`${node.position_pct_y}%`}
                  x2="50%"
                  y2="50%"
                  stroke={node.is_critical ? '#fca5a5' : '#e4e4e7'}
                  strokeWidth="1.5"
                  strokeDasharray={node.is_critical ? '4 4' : undefined}
                />
              ))}
            </svg>

            {/* Edge Nodes */}
            {edgeNodes.map((node: any) => (
              <div
                key={node.id}
                className={`absolute bg-secondary/50 border ${node.is_critical ? 'border-red-500/30' : 'border-slate-700'} p-2.5 rounded-xl shadow-sm text-center z-10 min-w-[100px] ${!node.is_critical ? 'opacity-80' : ''}`}
                style={{ top: `${node.position_pct_y}%`, left: `${node.position_pct_x}%`, transform: 'translate(-50%, -50%)' }}
              >
                <p className="text-[12px] font-semibold text-slate-900 dark:text-slate-100">{node.name}</p>
                <p className={`text-[10px] font-medium ${node.is_critical ? 'text-red-500' : 'text-slate-500'} mt-0.5`}>{node.delay}</p>
              </div>
            ))}

            {/* Center Node */}
            {centerNode && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-red-500/30 flex items-center justify-center z-10 bg-red-500/10 backdrop-blur-sm shadow-[0_0_30px_rgba(239,68,68,0.15)]">
                <div className="text-center">
                  <p className="text-[11px] font-bold text-red-600 tracking-wider">{centerNode.name}</p>
                  <p className="text-[9px] text-red-400 uppercase tracking-widest mt-1">{centerNode.delay}</p>
                </div>
              </div>
            )}
          </div>

          <div className="absolute bottom-6 right-6 text-[12px] font-semibold text-red-600 z-10 bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20">
            Toplam Biriken Gecikme: {summary?.totalDelayDays ?? '—'} İş Günü
          </div>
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
              {filteredRoi.map((item: any, i: number) => {
                const IconComp = (iconMap as any)[item.icon] || BrainCircuit;
                const colorMap = {
                  emerald: { text: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-200/60', dot: 'bg-emerald-500/100' },
                  blue: { text: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-200/60', dot: 'bg-blue-500/100' },
                };
                const colors = (colorMap as any)[item.health_color] || colorMap.emerald;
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
