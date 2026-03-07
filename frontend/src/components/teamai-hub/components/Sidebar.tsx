import React, { useState } from 'react';
import Link from 'next/link';
import { LayoutDashboard, Settings, BrainCircuit, X, Users, ChevronLeft } from 'lucide-react';
import { PageId } from '../App';

interface SidebarProps {
  currentPage: PageId;
  setCurrentPage: (id: PageId) => void;
}

export default function Sidebar({ currentPage, setCurrentPage }: SidebarProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const pages = [
    { id: 'dashboard', name: 'Ana Panel', icon: LayoutDashboard },
    { id: 'team', name: 'Takım Yönetimi', icon: Users },
  ] as const;

  return (
    <aside className="w-64 bg-[#FBFBFD] border-r border-zinc-200/80 flex flex-col shrink-0">
      <div className="h-16 flex items-center gap-3 px-6 border-b border-zinc-200/80">
        <div className="bg-zinc-900 p-1.5 rounded-lg text-white shadow-sm">
          <BrainCircuit size={18} strokeWidth={2} />
        </div>
        <h1 className="text-sm font-semibold text-zinc-900 tracking-tight">TeamAI Hub</h1>
      </div>

      <div className="p-4 flex-1">
        <h2 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-3 px-2">Platform</h2>
        <div className="space-y-0.5">
          {pages.map((page) => {
            const Icon = page.icon;
            const isActive = currentPage === page.id;
            return (
              <button
                key={page.id}
                onClick={() => setCurrentPage(page.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 ${isActive
                  ? 'bg-white text-zinc-900 shadow-sm border border-zinc-200/60 font-medium'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50 border border-transparent font-medium'
                  }`}
              >
                <Icon size={16} strokeWidth={isActive ? 2 : 1.5} className={isActive ? 'text-zinc-900' : 'text-zinc-400'} />
                <span className="text-[13px]">{page.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-zinc-200/80 space-y-1">
        <Link
          href="/dashboard"
          className="w-full flex items-center gap-3 px-3 py-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50 rounded-lg transition-all duration-200 group border border-transparent"
        >
          <ChevronLeft size={16} strokeWidth={1.5} className="text-zinc-400 group-hover:text-zinc-600" />
          <span className="font-medium text-[13px]">Back to ZenTeam</span>
        </Link>
        <button onClick={() => setIsSettingsOpen(true)} className="w-full flex items-center gap-3 px-3 py-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100/50 rounded-lg transition-colors border border-transparent">
          <Settings size={16} strokeWidth={1.5} />
          <span className="font-medium text-[13px]">Ayarlar</span>
        </button>
      </div>

      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsSettingsOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50/50">
              <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">Ayarlar</h2>
              <button onClick={() => setIsSettingsOpen(false)} className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/50 rounded-lg transition-colors"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-[13px] text-zinc-600">Ayarlar paneli yakında eklenecektir. Şu an için yapılandırma seçenekleri mevcut değildir.</div>
            </div>
            <div className="p-4 border-t border-zinc-100 bg-zinc-50/50 flex justify-end">
              <button onClick={() => setIsSettingsOpen(false)} className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-[13px] font-medium hover:bg-zinc-800 transition-all shadow-sm">Kapat</button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
