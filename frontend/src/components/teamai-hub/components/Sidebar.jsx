import React, { useState } from 'react';
import { LayoutDashboard, Network, Activity, ShieldAlert, Settings, BrainCircuit, X, Users, ArrowLeft } from 'lucide-react';
import Link from 'next/link';


export default function Sidebar({ currentPage, setCurrentPage }) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const pages = [
    { id: 'dashboard', name: 'Ana Panel', icon: LayoutDashboard },
    { id: 'workflow', name: 'İş Akışı & Bağımlılık', icon: Network },
    { id: 'health-matrix', name: 'Sağlık Matrisi', icon: Activity },
    { id: 'risk-dashboard', name: 'Risk Simülasyonu', icon: ShieldAlert },
    { id: 'team', name: 'Takım Yönetimi', icon: Users },
  ];

  return (
    <aside className="w-64 bg-[#0a0f1e] border-r border-slate-700/50 flex flex-col shrink-0">
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-700/50">
        <div className="bg-blue-600 p-1.5 rounded-lg text-white shadow-sm">
          <BrainCircuit size={18} strokeWidth={2} />
        </div>
        <h1 className="text-sm font-semibold text-slate-50 tracking-tight">TeamAI Hub</h1>
      </div>

      <div className="p-4 flex-1">
        <h2 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-3 px-2">Platform</h2>
        <div className="space-y-0.5">
          {pages.map((page) => {
            const Icon = page.icon;
            const isActive = currentPage === page.id;
            return (
              <button
                key={page.id}
                onClick={() => setCurrentPage(page.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 ${isActive
                  ? 'bg-blue-600/20 text-blue-400 shadow-sm shadow-blue-500/10 border border-blue-500/30 font-medium ring-1 ring-blue-500/10'
                  : 'text-slate-400 hover:text-slate-50 hover:bg-slate-800 border border-transparent font-medium hover:shadow-sm hover:shadow-slate-700/20'
                  }`}
              >
                <Icon size={16} strokeWidth={isActive ? 2 : 1.5} className={isActive ? 'text-slate-50 drop-shadow-[0_0_6px_rgba(59,130,246,0.5)]' : 'text-slate-500'} />
                <span className="text-[13px]">{page.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-slate-700/50 space-y-1">
        <Link href="/" className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors border border-transparent group">
          <ArrowLeft size={16} strokeWidth={1.5} className="group-hover:-translate-x-1 transition-transform" />
          <span className="font-medium text-[13px]">ZenTeam'e Dön</span>
        </Link>
        <button onClick={() => setIsSettingsOpen(true)} className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-slate-50 hover:bg-[#0d1321] rounded-lg transition-colors border border-transparent">
          <Settings size={16} strokeWidth={1.5} />
          <span className="font-medium text-[13px]">Ayarlar</span>
        </button>
      </div>

      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsSettingsOpen(false)} />
          <div className="relative bg-[#0d1321] rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-4 border-b border-slate-700/50 flex justify-between items-center bg-slate-800/50">
              <h2 className="text-lg font-bold text-slate-50 flex items-center gap-2">Ayarlar</h2>
              <button onClick={() => setIsSettingsOpen(false)} className="p-1.5 text-slate-500 hover:text-slate-300 hover:bg-slate-700 rounded-lg transition-colors"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-[13px] text-slate-400">Ayarlar paneli yakında eklenecektir. Şu an için yapılandırma seçenekleri mevcut değildir.</div>
            </div>
            <div className="p-4 border-t border-slate-700/50 bg-slate-800/50 flex justify-end">
              <button onClick={() => setIsSettingsOpen(false)} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-700 transition-all shadow-sm">Kapat</button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
