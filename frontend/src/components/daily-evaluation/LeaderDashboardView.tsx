import React, { useState } from 'react';
import { LayoutDashboard, Users, AlertTriangle, TrendingUp, TrendingDown, CheckCircle2, XCircle, Clock, Target, Award, ChevronDown, ChevronUp, Lightbulb, UserPlus, Zap, Info } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function LeaderDashboardView() {
  const { isAdmin } = useAppContext();
  const [expandedMember, setExpandedMember] = useState<string | null>(null);
  const [showRecommendation, setShowRecommendation] = useState(false);
  const [recDifficulty, setRecDifficulty] = useState(5);
  const [recPriority, setRecPriority] = useState('medium');

  // Mock data
  const dashboardData = {
    team_summary: { team_size: 5, avg_overall_score: 69.6, avg_completion_rate: 72.5, avg_report_score: 71.7, total_tasks: 85, total_completed: 75 },
    members: [
      { user_id: 'u1', full_name: 'Ahmet Yılmaz', role: 'admin', overall_score: 87.5, completion_rate: 92.3, avg_report_score: 85.0, tasks_in_progress: 3, tasks_completed: 24, tasks_total: 26, total_badges: 5, strengths_count: 4, weaknesses_count: 0 },
      { user_id: 'u2', full_name: 'Elif Kaya', role: 'member', overall_score: 78.2, completion_rate: 85.7, avg_report_score: 78.5, tasks_in_progress: 2, tasks_completed: 18, tasks_total: 21, total_badges: 3, strengths_count: 3, weaknesses_count: 1 },
      { user_id: 'u3', full_name: 'Mehmet Demir', role: 'member', overall_score: 71.8, completion_rate: 75.0, avg_report_score: 72.0, tasks_in_progress: 4, tasks_completed: 15, tasks_total: 20, total_badges: 2, strengths_count: 2, weaknesses_count: 1 },
      { user_id: 'u4', full_name: 'Zeynep Çelik', role: 'member', overall_score: 65.3, completion_rate: 66.7, avg_report_score: 68.0, tasks_in_progress: 1, tasks_completed: 12, tasks_total: 18, total_badges: 1, strengths_count: 1, weaknesses_count: 2 },
      { user_id: 'u5', full_name: 'Can Öztürk', role: 'member', overall_score: 45.0, completion_rate: 42.9, avg_report_score: 55.0, tasks_in_progress: 6, tasks_completed: 6, tasks_total: 14, total_badges: 0, strengths_count: 0, weaknesses_count: 3 },
    ],
    top_performers: [
      { user_id: 'u1', full_name: 'Ahmet Yılmaz', overall_score: 87.5 },
      { user_id: 'u2', full_name: 'Elif Kaya', overall_score: 78.2 },
      { user_id: 'u3', full_name: 'Mehmet Demir', overall_score: 71.8 },
    ],
    needs_attention: [
      { user_id: 'u5', full_name: 'Can Öztürk', overall_score: 45.0 },
    ],
    alerts: [
      { type: 'overloaded', severity: 'warning', user_id: 'u5', full_name: 'Can Öztürk', message: 'Can Öztürk aşırı yüklü (6 aktif görev)' },
      { type: 'low_performance', severity: 'caution', user_id: 'u5', full_name: 'Can Öztürk', message: 'Can Öztürk performansı düşük (skor: 45.0)' },
    ],
  };

  const mockRecommendations = [
    { rank: 1, full_name: 'Zeynep Çelik', recommendation: 'En uygun aday', recommendation_score: 82.5, active_tasks: 1, completion_rate: 66.7, reasons: ['Şu anda düşük iş yükü (1 aktif görev)', 'Zorluk seviyesi uyumlu'] },
    { rank: 2, full_name: 'Elif Kaya', recommendation: 'İkinci en uygun', recommendation_score: 75.3, active_tasks: 2, completion_rate: 85.7, reasons: ['Düşük iş yükü (2 aktif görev)', 'Yüksek tamamlama oranı (%85.7)'] },
    { rank: 3, full_name: 'Ahmet Yılmaz', recommendation: 'Üçüncü seçenek', recommendation_score: 68.1, active_tasks: 3, completion_rate: 92.3, reasons: ['Orta iş yükü (3 aktif görev)', 'Yüksek tamamlama oranı (%92.3)'] },
  ];

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600';
    if (score >= 60) return 'text-blue-600';
    if (score >= 40) return 'text-amber-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 80) return 'bg-emerald-50 border-emerald-200';
    if (score >= 60) return 'bg-blue-50 border-blue-200';
    if (score >= 40) return 'bg-amber-50 border-amber-200';
    return 'bg-red-50 border-red-200';
  };

  const getAlertIcon = (severity: string) => {
    switch (severity) {
      case 'warning': return <AlertTriangle className="text-amber-500" size={18} />;
      case 'caution': return <XCircle className="text-red-500" size={18} />;
      default: return <Info className="text-blue-500" size={18} />;
    }
  };

  const getAlertBg = (severity: string) => {
    switch (severity) {
      case 'warning': return 'bg-amber-50 border-amber-200';
      case 'caution': return 'bg-red-50 border-red-200';
      default: return 'bg-blue-50 border-blue-200';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
              <LayoutDashboard className="text-white" size={20} />
            </div>
            Lider Dashboard
          </h1>
          <p className="text-slate-500 mt-1 text-sm">Takım performans özeti, uyarılar ve görev öneri motoru</p>
        </div>
      </div>

      {/* Team Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center"><Users size={18} className="text-blue-600" /></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Takım</span>
          </div>
          <div className="text-2xl font-black text-slate-800">{dashboardData.team_summary.team_size}</div>
          <div className="text-xs text-slate-400 mt-1">Üye</div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center"><Target size={18} className="text-emerald-600" /></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ort. Skor</span>
          </div>
          <div className={`text-2xl font-black ${getScoreColor(dashboardData.team_summary.avg_overall_score)}`}>{dashboardData.team_summary.avg_overall_score}</div>
          <div className="text-xs text-slate-400 mt-1">/ 100</div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center"><CheckCircle2 size={18} className="text-amber-600" /></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tamamlama</span>
          </div>
          <div className="text-2xl font-black text-slate-800">%{dashboardData.team_summary.avg_completion_rate}</div>
          <div className="text-xs text-slate-400 mt-1">{dashboardData.team_summary.total_completed}/{dashboardData.team_summary.total_tasks} görev</div>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center"><Award size={18} className="text-purple-600" /></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Rapor Skoru</span>
          </div>
          <div className="text-2xl font-black text-slate-800">{dashboardData.team_summary.avg_report_score}</div>
          <div className="text-xs text-slate-400 mt-1">Ortalama</div>
        </div>
      </div>

      {/* Alerts */}
      {dashboardData.alerts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle size={16} /> Uyarılar ({dashboardData.alerts.length})
          </h2>
          {dashboardData.alerts.map((alert, idx) => (
            <div key={idx} className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${getAlertBg(alert.severity)}`}>
              {getAlertIcon(alert.severity)}
              <span className="text-sm font-medium text-slate-700">{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Members Grid */}
      <div>
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Users size={16} /> Tüm Üyeler
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {dashboardData.members.map((member) => (
            <div 
              key={member.user_id}
              className={`bg-white rounded-2xl shadow-sm border border-slate-100 p-5 hover:border-blue-200 transition-all cursor-pointer ${expandedMember === member.user_id ? 'ring-2 ring-blue-200' : ''}`}
              onClick={() => setExpandedMember(expandedMember === member.user_id ? null : member.user_id)}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-sm bg-gradient-to-br ${
                    member.overall_score >= 80 ? 'from-emerald-400 to-emerald-500' :
                    member.overall_score >= 60 ? 'from-blue-400 to-blue-500' :
                    member.overall_score >= 40 ? 'from-amber-400 to-amber-500' :
                    'from-red-400 to-red-500'
                  }`}>
                    {member.full_name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-slate-800 text-sm">{member.full_name}</div>
                    <div className="text-xs text-slate-400">{member.role}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-1 rounded-lg text-sm font-bold border ${getScoreBg(member.overall_score)} ${getScoreColor(member.overall_score)}`}>
                    {member.overall_score}
                  </span>
                  {expandedMember === member.user_id ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-3">
                <div className={`h-full rounded-full transition-all duration-500 ${
                  member.overall_score >= 80 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' :
                  member.overall_score >= 60 ? 'bg-gradient-to-r from-blue-400 to-blue-500' :
                  member.overall_score >= 40 ? 'bg-gradient-to-r from-amber-400 to-amber-500' :
                  'bg-gradient-to-r from-red-400 to-red-500'
                }`} style={{ width: `${member.overall_score}%` }} />
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div><div className="text-xs font-bold text-slate-800">{member.tasks_completed}/{member.tasks_total}</div><div className="text-[10px] text-slate-400">Görev</div></div>
                <div><div className="text-xs font-bold text-slate-800">%{member.completion_rate}</div><div className="text-[10px] text-slate-400">Tamamlama</div></div>
                <div><div className="text-xs font-bold text-slate-800">{member.avg_report_score}</div><div className="text-[10px] text-slate-400">Rapor</div></div>
                <div><div className="text-xs font-bold text-slate-800">{member.tasks_in_progress}</div><div className="text-[10px] text-slate-400">Aktif</div></div>
              </div>

              {expandedMember === member.user_id && (
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp size={14} className="text-emerald-500" />
                    <span className="text-slate-600">{member.strengths_count} güçlü yan</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingDown size={14} className="text-red-500" />
                    <span className="text-slate-600">{member.weaknesses_count} gelişim alanı</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Award size={14} className="text-amber-500" />
                    <span className="text-slate-600">{member.total_badges} rozet</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Task Recommendation Engine */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Lightbulb size={20} className="text-amber-500" />
            Görev Atama Önerisi (AI)
          </h2>
          <button
            onClick={() => setShowRecommendation(!showRecommendation)}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl text-sm font-bold hover:from-blue-600 hover:to-blue-700 transition-all shadow-sm"
          >
            <Zap size={16} />
            {showRecommendation ? 'Gizle' : 'Öneri Al'}
          </button>
        </div>

        {!showRecommendation && (
          <p className="text-sm text-slate-500">Bir görevin zorluk ve öncelik bilgilerini girin, size en uygun üyeyi önerelim.</p>
        )}

        {showRecommendation && (
          <div className="space-y-4">
            {/* Input Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Zorluk Seviyesi</label>
                <input
                  type="range" min="1" max="10" value={recDifficulty}
                  onChange={(e) => setRecDifficulty(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <div className="text-center text-sm font-bold text-blue-600 mt-1">{recDifficulty}/10</div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Öncelik</label>
                <div className="flex gap-2">
                  {['low', 'medium', 'high', 'urgent'].map(p => (
                    <button
                      key={p}
                      onClick={() => setRecPriority(p)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        recPriority === p
                          ? p === 'urgent' ? 'bg-red-500 text-white' : p === 'high' ? 'bg-amber-500 text-white' : p === 'medium' ? 'bg-blue-500 text-white' : 'bg-slate-500 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {p === 'low' ? 'Düşük' : p === 'medium' ? 'Orta' : p === 'high' ? 'Yüksek' : 'Acil'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Recommendations */}
            <div className="space-y-3">
              {mockRecommendations.map((rec) => (
                <div key={rec.rank} className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${
                  rec.rank === 1 ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-100 hover:border-blue-200'
                }`}>
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shadow-sm ${
                    rec.rank === 1 ? 'bg-gradient-to-br from-emerald-400 to-emerald-500 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    #{rec.rank}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-slate-800 text-sm">{rec.full_name}</span>
                      {rec.rank === 1 && <span className="px-2 py-0.5 bg-emerald-500 text-white text-[10px] font-bold rounded-md uppercase">Önerilen</span>}
                    </div>
                    <div className="text-xs text-slate-500">{rec.reasons.join(' • ')}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-lg font-black ${rec.rank === 1 ? 'text-emerald-600' : 'text-slate-600'}`}>{rec.recommendation_score}</div>
                    <div className="text-[10px] text-slate-400">puan</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
