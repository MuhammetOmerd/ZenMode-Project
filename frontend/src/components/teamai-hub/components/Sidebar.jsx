'use client'
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Network, Activity, ShieldAlert, Settings, BrainCircuit, X, Users, ArrowLeft, Menu } from 'lucide-react';
import Link from 'next/link';


export default function Sidebar({ currentPage, setCurrentPage }) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const pages = [
    { id: 'dashboard', name: 'Ana Panel', icon: LayoutDashboard },
    { id: 'workflow', name: 'İş Akışı & Bağımlılık', icon: Network },
    { id: 'health-matrix', name: 'Sağlık Matrisi', icon: Activity },
    { id: 'risk-dashboard', name: 'Risk Simülasyonu', icon: ShieldAlert },
    { id: 'team', name: 'Takım Yönetimi', icon: Users },
  ];

  const handlePageClick = (pageId) => {
    setCurrentPage(pageId);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <>
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-700/50">
        <div className="bg-blue-600 p-1.5 rounded-lg text-white shadow-sm">
          <BrainCircuit size={18} strokeWidth={2} />
        </div>
        <h1 className="text-sm font-semibold text-slate-50 tracking-tight">TeamAI Hub</h1>
        {/* Close button for mobile */}
        <button
          onClick={() => setMobileOpen(false)}
          className="ml-auto lg:hidden text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X size={18} />
        </button>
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
                onClick={() => handlePageClick(page.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 btn-press ${isActive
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
        <button onClick={() => setIsSettingsOpen(true)} className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-slate-50 hover:bg-[#0d1321] rounded-lg transition-colors border border-transparent btn-press">
          <Settings size={16} strokeWidth={1.5} />
          <span className="font-medium text-[13px]">Ayarlar</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile hamburger button */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 bg-[#111827] border border-slate-700 p-2 rounded-xl shadow-lg text-slate-400 hover:text-white transition-colors btn-press"
      >
        <Menu size={20} />
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#0a0f1e] border-r border-slate-700/50 flex-col shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-sidebar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="relative w-64 h-full bg-[#0a0f1e] border-r border-slate-700/50 flex flex-col shadow-2xl"
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings modal */}
      <AnimatePresence>
        {isSettingsOpen && (
          <motion.div
            key="settings-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsSettingsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative bg-[#0d1321] rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-700/50 flex justify-between items-center bg-slate-800/50">
                <h2 className="text-lg font-bold text-slate-50 flex items-center gap-2">Ayarlar</h2>
                <button onClick={() => setIsSettingsOpen(false)} className="p-1.5 text-slate-500 hover:text-slate-300 hover:bg-slate-700 rounded-lg transition-colors"><X size={18} /></button>
              </div>
              <div className="p-5 space-y-4">
                <div className="text-[13px] text-slate-400">Ayarlar paneli yakında eklenecektir. Şu an için yapılandırma seçenekleri mevcut değildir.</div>
              </div>
              <div className="p-4 border-t border-slate-700/50 bg-slate-800/50 flex justify-end">
                <button onClick={() => setIsSettingsOpen(false)} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-700 transition-all shadow-sm btn-press">Kapat</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
