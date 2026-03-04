import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Search, Bell, Zap, Command, User, Settings, LogOut } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { notificationsApi, dashboardApi } from '../lib/api';
import NotificationPanel from './NotificationPanel';
import SearchModal from './SearchModal';

export default function Header() {
  const { data: unreadData, refetch: refetchUnread } = useApi(() => notificationsApi.getUnreadCount());
  const { data: summary } = useApi(() => dashboardApi.getSummary());
  const unreadCount = unreadData?.count ?? 0;
  const xp = summary?.userXp ?? '0';

  const [notifOpen, setNotifOpen] = useState(false);

  const handleNotifClose = useCallback(() => {
    setNotifOpen(false);
    refetchUnread();
  }, [refetchUnread]);

  const handleCountUpdate = useCallback(() => {
    refetchUnread();
  }, [refetchUnread]);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Handle Cmd+K to open search anywhere
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  // Close profile dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []); return (
    <>
      <header className="h-16 bg-white/80 backdrop-blur-md border-b border-zinc-200/80 flex items-center justify-between px-8 sticky top-0 z-10 shrink-0">
        <div
          className="flex-1 max-w-md relative group cursor-pointer"
          onClick={() => setIsSearchOpen(true)}
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-zinc-900 transition-colors pointer-events-none" size={16} strokeWidth={1.5} />
          <div className="w-full pl-9 pr-12 py-2 bg-zinc-100/50 hover:bg-zinc-100 border border-transparent rounded-lg text-[13px] text-zinc-500 transition-all flex items-center h-[38px]">
            Ara veya komut yaz...
          </div>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 bg-white border border-zinc-200 rounded shadow-sm">
              <Command size={10} className="mr-0.5" /> K
            </kbd>
          </div>
        </div>

        <div className="flex items-center gap-5 ml-4">
          <div className="flex items-center gap-1.5 bg-zinc-900 text-white px-2.5 py-1 rounded-md text-[11px] font-medium shadow-sm">
            <Zap size={12} className="fill-amber-400 text-amber-400" />
            <span>{xp} XP</span>
          </div>

          <button
            onClick={() => setNotifOpen(true)}
            className="relative text-zinc-400 hover:text-zinc-900 transition-colors"
          >
            <Bell size={18} strokeWidth={1.5} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-bold text-white px-0.5">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <div className="relative" ref={profileRef}>
            <div
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="h-8 w-8 rounded-full overflow-hidden border-2 border-zinc-200 cursor-pointer hover:border-zinc-300 transition-all shadow-sm"
            >
              <img src="https://i.pravatar.cc/150?u=admin" alt="Profil" className="w-full h-full object-cover" />
            </div>

            {isProfileOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-zinc-200 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="px-4 py-3 border-b border-zinc-100 bg-zinc-50/50">
                  <p className="text-[13px] font-semibold text-zinc-900">Admin Kullanıcı</p>
                  <p className="text-[11px] text-zinc-500 truncate">admin@oburmodul.com</p>
                </div>
                <div className="p-1.5">
                  <button className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors text-left">
                    <User size={15} className="text-zinc-400" /> Profilim
                  </button>
                  <button className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors text-left">
                    <Settings size={15} className="text-zinc-400" /> Ayarlar
                  </button>
                </div>
                <div className="p-1.5 border-t border-zinc-100">
                  <button className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors text-left">
                    <LogOut size={15} className="text-red-500" /> Çıkış Yap
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <NotificationPanel
        isOpen={notifOpen}
        onClose={handleNotifClose}
        onCountUpdate={handleCountUpdate}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />
    </>
  );
}
