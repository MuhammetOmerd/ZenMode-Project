import React, { useState } from 'react';
import { Scale, AlertTriangle, UserCheck, Clock, ArrowRightLeft, Gauge, TrendingUp, TrendingDown, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function WorkloadView() {
  const { isAdmin } = useAppContext();
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [predDifficulty, setPredDifficulty] = useState(5);

  // Mock workload data
  const workloadData = {
    team_summary: { team_size: 5, total_active_tasks: 16, avg_workload: 3.2, balance_score: 62.5 },
    members: [
      { user_id: 'u1', full_name: 'Ahmet Yılmaz', role: 'admin', active_tasks: 3, completed_this_week: 4, overdue_tasks: 0, workload_status: 'balanced' },
      { user_id: 'u2', full_name: 'Elif Kaya', role: 'member', active_tasks: 2, completed_this_week: 3, overdue_tasks: 0, workload_status: 'light' },
      { user_id: 'u3', full_name: 'Mehmet Demir', role: 'member', active_tasks: 4, completed_this_week: 2, overdue_tasks: 1, workload_status: 'heavy' },
      { user_id: 'u4', full_name: 'Zeynep Çelik', role: 'member', active_tasks: 1, completed_this_week: 1, overdue_tasks: 0, workload_status: 'light' },
      { user_id: 'u5', full_name: 'Can Öztürk', role: 'member', active_tasks: 6, completed_this_week: 0, overdue_tasks: 3, workload_status: 'overloaded' },
    ],
    alerts: [
      { type: 'overloaded', severity: 'warning', message: '⚠️ Can Öztürk aşırı yüklü (6 aktif görev). Bazı görevleri yeniden dağıtmayı düşünün.', user_id: 'u5' },
      { type: 'overdue', severity: 'caution', message: '🔴 Can Öztürk — 3 gecikmiş görev var!', user_id: 'u5' },
      { type: 'overdue', severity: 'caution', message: '🔴 Mehmet Demir — 1 gecikmiş görev var!', user_id: 'u3' },
    ],
    recommendations: [
      { action: 'transfer', from_user: 'Can Öztürk', from_user_id: 'u5', to_user: 'Zeynep Çelik', to_user_id: 'u4', suggested_count: 2, message: "Can Öztürk'ten Zeynep Çelik'e 2 görev aktarılabilir" },
      { action: 'transfer', from_user: 'Can Öztürk', from_user_id: 'u5', to_user: 'Elif Kaya', to_user_id: 'u2', suggested_count: 1, message: "Can Öztürk'ten Elif Kaya'ya 1 görev aktarılabilir" },
    ],
  };

  const mockPrediction = {
    prediction: { estimated_days: 3.2, estimated_display: '3.2 gün', difficulty_factor: 1.1 },
    confidence: 'medium',
    message: 'Bu üyenin benzer zorluk seviyesindeki görevleri ortalama 3.2 günde tamamladığı tahmin ediliyor',
    data_points: 8,
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'overloaded': return 'bg-red-500';
      case 'heavy': return 'bg-amber-500';
      case 'balanced': return 'bg-emerald-500';
      case 'light': return 'bg-blue-500';
      case 'idle': return 'bg-slate-300';
      default: return 'bg-slate-400';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'overloaded': return 'Aşırı Yüklü';
      case 'heavy': return 'Ağır';
      case 'balanced': return 'Dengeli';
      case 'light': return 'Hafif';
      case 'idle': return 'Boşta';
      default: return status;
    }
  };

  const getStatusBorderColor = (status: string) => {
    switch (status) {
      case 'overloaded': return 'border-red-200 bg-red-50/50';
      case 'heavy': return 'border-amber-200 bg-amber-50/50';
      case 'balanced': return 'border-emerald-200 bg-emerald-50/50';
      case 'light': return 'border-blue-200 bg-blue-50/50';
      case 'idle': return 'border-slate-200 bg-slate-50/50';
      default: return 'border-slate-200';
    }
  };

  const getBalanceScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600';
    if (score >= 60) return 'text-amber-600';
    return 'text-red-600';
  };

  const maxActiveForBar = Math.max(...workloadData.members.map(m => m.active_tasks), 1);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-600 flex items-center justify-center shadow-sm">
            <Scale className="text-white" size={20} />
          </div>
          İş Yükü Dengesi
        </h1>
        <p className="text-slate-500 mt-1 text-sm">Takım üyeleri arasında görev dağılımı analizi ve dengeleme önerileri</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Toplam Aktif</div>
          <div className="text-2xl font-black text-slate-800">{workloadData.team_summary.total_active_tasks}</div>
          <div className="text-xs text-slate-400">görev</div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Ort. İş Yükü</div>
          <div className="text-2xl font-black text-slate-800">{workloadData.team_summary.avg_workload}</div>
          <div className="text-xs text-slate-400">görev/üye</div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Denge Skoru</div>
          <div className={`text-2xl font-black ${getBalanceScoreColor(workloadData.team_summary.balance_score)}`}>{workloadData.team_summary.balance_score}</div>
          <div className="text-xs text-slate-400">/ 100</div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Takım</div>
          <div className="text-2xl font-black text-slate-800">{workloadData.team_summary.team_size}</div>
          <div className="text-xs text-slate-400">üye</div>
        </div>
      </div>

      {/* Workload Bars */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-5 flex items-center gap-2">
          <Gauge size={16} /> Üye Bazında İş Yükü
        </h2>
        <div className="space-y-4">
          {workloadData.members.map((member) => (
            <div 
              key={member.user_id} 
              className={`p-4 rounded-xl border transition-all cursor-pointer ${getStatusBorderColor(member.workload_status)} ${selectedMember === member.user_id ? 'ring-2 ring-blue-300' : ''}`}
              onClick={() => setSelectedMember(selectedMember === member.user_id ? null : member.user_id)}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs ${getStatusColor(member.workload_status)}`}>
                    {member.full_name.charAt(0)}
                  </div>
                  <div>
                    <span className="font-bold text-slate-800 text-sm">{member.full_name}</span>
                    <span className={`ml-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                      member.workload_status === 'overloaded' ? 'bg-red-100 text-red-600' :
                      member.workload_status === 'heavy' ? 'bg-amber-100 text-amber-600' :
                      member.workload_status === 'balanced' ? 'bg-emerald-100 text-emerald-600' :
                      member.workload_status === 'light' ? 'bg-blue-100 text-blue-600' :
                      'bg-slate-100 text-slate-500'
                    }`}>{getStatusLabel(member.workload_status)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Loader2 size={12} /> {member.active_tasks} aktif</span>
                  <span className="flex items-center gap-1"><CheckCircle2 size={12} className="text-emerald-500" /> {member.completed_this_week} bu hafta</span>
                  {member.overdue_tasks > 0 && (
                    <span className="flex items-center gap-1 text-red-500"><XCircle size={12} /> {member.overdue_tasks} gecikmiş</span>
                  )}
                </div>
              </div>
              {/* Load bar */}
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-700 ${getStatusColor(member.workload_status)}`}
                  style={{ width: `${(member.active_tasks / maxActiveForBar) * 100}%` }}
                />
              </div>

              {/* Prediction panel when selected */}
              {selectedMember === member.user_id && (
                <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Clock size={14} /> Tamamlama Süresi Tahmini
                  </h3>
                  <div className="flex items-center gap-3">
                    <label className="text-xs text-slate-500">Zorluk:</label>
                    <input type="range" min="1" max="10" value={predDifficulty} onChange={(e) => setPredDifficulty(Number(e.target.value))} className="flex-1 accent-blue-600" />
                    <span className="text-sm font-bold text-blue-600 w-8">{predDifficulty}/10</span>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-blue-800">Tahmini Süre</span>
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                        mockPrediction.confidence === 'high' ? 'bg-emerald-100 text-emerald-600' :
                        mockPrediction.confidence === 'medium' ? 'bg-amber-100 text-amber-600' :
                        'bg-red-100 text-red-600'
                      }`}>{mockPrediction.confidence === 'high' ? 'Yüksek güven' : mockPrediction.confidence === 'medium' ? 'Orta güven' : 'Düşük güven'}</span>
                    </div>
                    <div className="text-2xl font-black text-blue-600">{mockPrediction.prediction.estimated_display}</div>
                    <p className="text-xs text-blue-600/70 mt-1">{mockPrediction.message}</p>
                    <div className="text-[10px] text-blue-400 mt-2">{mockPrediction.data_points} geçmiş görev analiz edildi</div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Alerts */}
      {workloadData.alerts.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
            <AlertTriangle size={16} /> Uyarılar
          </h2>
          <div className="space-y-2">
            {workloadData.alerts.map((alert, idx) => (
              <div key={idx} className={`p-3 rounded-xl border ${
                alert.severity === 'warning' ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'
              }`}>
                <span className="text-sm font-medium text-slate-700">{alert.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transfer Recommendations */}
      {workloadData.recommendations.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
            <ArrowRightLeft size={16} /> Yeniden Dağıtım Önerileri
          </h2>
          <div className="space-y-3">
            {workloadData.recommendations.map((rec, idx) => (
              <div key={idx} className="flex items-center gap-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                  <TrendingDown size={16} className="text-red-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">{rec.message}</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                  <TrendingUp size={16} className="text-emerald-500" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
