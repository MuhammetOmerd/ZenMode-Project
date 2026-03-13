import React, { useState, useEffect } from 'react';
import { Trophy, Crown, Medal, TrendingUp, TrendingDown, Minus, BarChart3, ArrowUpDown, RefreshCw } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';
import { profilesApi } from '@/lib/api';

export function TeamRankingView() {
  const { isAdmin } = useAppContext();
  const [rankings, setRankings] = useState<any[]>([]);
  const [comparison, setComparison] = useState<any>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teamId] = useState('default-team');

  // Mock data for display since we don't have auth tokens in the frontend yet
  const mockRankings = [
    { rank: 1, user_id: 'u1', full_name: 'Ahmet Yılmaz', email: 'ahmet@zen.com', role: 'admin', overall_score: 87.5, tasks_completed: 24, completion_rate: 92.3, avg_report_score: 85.0, total_badges: 5, total_points: 450 },
    { rank: 2, user_id: 'u2', full_name: 'Elif Kaya', email: 'elif@zen.com', role: 'member', overall_score: 78.2, tasks_completed: 18, completion_rate: 85.7, avg_report_score: 78.5, total_badges: 3, total_points: 320 },
    { rank: 3, user_id: 'u3', full_name: 'Mehmet Demir', email: 'mehmet@zen.com', role: 'member', overall_score: 71.8, tasks_completed: 15, completion_rate: 75.0, avg_report_score: 72.0, total_badges: 2, total_points: 210 },
    { rank: 4, user_id: 'u4', full_name: 'Zeynep Çelik', email: 'zeynep@zen.com', role: 'member', overall_score: 65.3, tasks_completed: 12, completion_rate: 66.7, avg_report_score: 68.0, total_badges: 1, total_points: 150 },
    { rank: 5, user_id: 'u5', full_name: 'Can Öztürk', email: 'can@zen.com', role: 'member', overall_score: 45.0, tasks_completed: 6, completion_rate: 42.9, avg_report_score: 55.0, total_badges: 0, total_points: 60 },
  ];

  const mockComparison = {
    member: { tasks: { completion_rate: 85.7, total: 21, completed: 18 }, reports: { avg_score: 78.5, total: 14 }, rewards: { total_badges: 3, total_points: 320 } },
    team_avg: { tasks: { completion_rate: 72.4, total: 17, completed: 15 }, reports: { avg_score: 71.7, total: 11 }, rewards: { total_badges: 2.2, total_points: 238 } },
    comparison: { completion_rate: 'above', report_score: 'above', badges: 'above', task_count: 'above' },
    team_size: 5,
  };

  useEffect(() => {
    setRankings(mockRankings);
  }, []);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Crown className="text-amber-500" size={24} />;
      case 2: return <Medal className="text-slate-400" size={22} />;
      case 3: return <Medal className="text-amber-700" size={20} />;
      default: return <span className="text-slate-400 font-bold text-lg">#{rank}</span>;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
    if (score >= 60) return 'text-blue-600 bg-blue-50 border-blue-200';
    if (score >= 40) return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-red-600 bg-red-50 border-red-200';
  };

  const getScoreBarWidth = (score: number) => `${Math.min(score, 100)}%`;

  const getScoreBarColor = (score: number) => {
    if (score >= 80) return 'bg-gradient-to-r from-emerald-400 to-emerald-500';
    if (score >= 60) return 'bg-gradient-to-r from-blue-400 to-blue-500';
    if (score >= 40) return 'bg-gradient-to-r from-amber-400 to-amber-500';
    return 'bg-gradient-to-r from-red-400 to-red-500';
  };

  const getComparisonIcon = (status: string) => {
    switch (status) {
      case 'above': return <TrendingUp className="text-emerald-500" size={16} />;
      case 'below': return <TrendingDown className="text-red-500" size={16} />;
      default: return <Minus className="text-slate-400" size={16} />;
    }
  };

  const getComparisonLabel = (status: string) => {
    switch (status) {
      case 'above': return { text: 'Takım ortalamasının üstünde', color: 'text-emerald-600' };
      case 'below': return { text: 'Takım ortalamasının altında', color: 'text-red-600' };
      default: return { text: 'Takım ortalamasında', color: 'text-slate-500' };
    }
  };

  const handleSelectMember = (userId: string) => {
    setSelectedMemberId(userId);
    setComparison(mockComparison);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-sm">
              <Trophy className="text-white" size={20} />
            </div>
            Takım Sıralaması
          </h1>
          <p className="text-slate-500 mt-1 text-sm">Performans skoruna göre ekip üyelerinin sıralaması</p>
        </div>
        <button 
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
          onClick={() => setRankings([...mockRankings])}
        >
          <RefreshCw size={16} />
          Yenile
        </button>
      </div>

      {/* Rankings Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="w-16 px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Sıra</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Üye</th>
                <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <span className="flex items-center gap-1 justify-center">Skor <ArrowUpDown size={12} /></span>
                </th>
                <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">Tamamlama</th>
                <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">Rapor Skoru</th>
                <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">Rozetler</th>
                <th className="px-4 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rankings.map((member, idx) => (
                <tr 
                  key={member.user_id}
                  className={`hover:bg-blue-50/50 transition-colors cursor-pointer ${
                    selectedMemberId === member.user_id ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                  } ${idx === 0 ? 'bg-amber-50/30' : ''}`}
                  onClick={() => handleSelectMember(member.user_id)}
                >
                  <td className="px-4 py-4 text-center">
                    {getRankIcon(member.rank)}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-sm ${
                        idx === 0 ? 'bg-gradient-to-br from-amber-400 to-orange-500' :
                        idx === 1 ? 'bg-gradient-to-br from-slate-300 to-slate-400' :
                        idx === 2 ? 'bg-gradient-to-br from-amber-600 to-amber-700' :
                        'bg-gradient-to-br from-blue-400 to-blue-500'
                      }`}>
                        {member.full_name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 text-sm">{member.full_name}</div>
                        <div className="text-xs text-slate-400">{member.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-sm font-bold border ${getScoreColor(member.overall_score)}`}>
                        {member.overall_score}
                      </span>
                      <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${getScoreBarColor(member.overall_score)}`} style={{ width: getScoreBarWidth(member.overall_score) }} />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="text-sm font-bold text-slate-700">%{member.completion_rate}</div>
                    <div className="text-xs text-slate-400">{member.tasks_completed} görev</div>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="text-sm font-bold text-slate-700">{member.avg_report_score}</div>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <Trophy size={14} className="text-amber-500" />
                      <span className="text-sm font-bold text-slate-700">{member.total_badges}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <button 
                      className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors"
                      onClick={(e) => { e.stopPropagation(); handleSelectMember(member.user_id); }}
                    >
                      Karşılaştır
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comparison Panel */}
      {comparison && selectedMemberId && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <BarChart3 size={20} className="text-blue-600" />
              Üye vs Takım Karşılaştırması
            </h2>
            <button onClick={() => { setComparison(null); setSelectedMemberId(null); }} className="text-xs text-slate-400 hover:text-slate-600">
              Kapat
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(comparison.comparison).map(([key, status]) => {
              const label = getComparisonLabel(status as string);
              const labels: Record<string, string> = {
                completion_rate: 'Tamamlama Oranı',
                report_score: 'Rapor Skoru',
                badges: 'Rozetler',
                task_count: 'Görev Sayısı',
              };
              return (
                <div key={key} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{labels[key] || key}</span>
                    {getComparisonIcon(status as string)}
                  </div>
                  <p className={`text-sm font-medium ${label.color}`}>{label.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
