'use client'
import React from 'react';
import { Activity, Users, Loader2 } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { usersApi, tasksApi } from '../lib/api';

export default function WorkloadAnalysis() {
  const { data: users, loading: loadingUsers } = useApi(() => usersApi.getAll());
  const { data: taskStats, loading: loadingStats } = useApi(() => tasksApi.getStats());

  if (loadingUsers || loadingStats || !users) {
    return (
      <div className="bg-[#111827] rounded-xl border border-slate-200 shadow-sm p-5 flex items-center justify-center min-h-[200px]">
        <Loader2 className="animate-spin text-slate-500" size={24} />
      </div>
    );
  }

  const totalCapacity = users.length > 0 ? Math.round(users.reduce((sum, u) => sum + u.workload, 0) / users.length) : 0;
  const riskyCount = users.filter(u => u.workload > 90).length;
  const totalTasks = taskStats?.total ?? 0;
  const doneTasks = taskStats?.done ?? 0;
  const donePercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div className="bg-[#111827] rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Activity size={18} className="text-indigo-500" />
          <h2 className="text-lg font-bold text-slate-800">İş Yükü Analizi</h2>
        </div>
        <span className="text-xs font-bold text-emerald-600 bg-emerald-500/10 px-2 py-1 rounded-md">Optimum Seviye</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="border border-slate-100 rounded-lg p-4 bg-slate-800">
          <p className="text-xs text-slate-500 font-medium mb-1">Takım Kapasitesi</p>
          <p className="text-2xl font-bold text-slate-800">%{totalCapacity}</p>
          <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2">
            <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${totalCapacity}%` }}></div>
          </div>
        </div>
        <div className="border border-slate-100 rounded-lg p-4 bg-slate-800">
          <p className="text-xs text-slate-500 font-medium mb-1">Tamamlanan Görev</p>
          <p className="text-2xl font-bold text-slate-800">{doneTasks} <span className="text-sm font-normal text-slate-400">/ {totalTasks}</span></p>
          <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2">
            <div className="bg-emerald-500/100 h-1.5 rounded-full" style={{ width: `${donePercent}%` }}></div>
          </div>
        </div>
        <div className="border border-slate-100 rounded-lg p-4 bg-slate-800">
          <p className="text-xs text-slate-500 font-medium mb-1">Riskli Görevler</p>
          <p className="text-2xl font-bold text-amber-600">{riskyCount}</p>
          <p className="text-[10px] text-slate-400 mt-1">Yapay zeka tarafından tespit edildi</p>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
          <Users size={16} /> Kişi Bazlı Dağılım
        </h3>
        <div className="space-y-3">
          {users.map(member => (
            <div key={member.id} className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-600 w-16">{member.name}</span>
              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className={`h-full ${member.workload_color} rounded-full`} style={{ width: `${member.workload}%` }}></div>
              </div>
              <span className="text-[10px] font-bold text-slate-500 w-16 text-right">{member.workload_status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
