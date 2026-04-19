import React, { useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  CalendarDays,
  Trophy,
  Users,
  Briefcase,
  Settings,
  Inbox,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  UserCircle,
  Image as ImageIcon,
  Crown,
  Scale,
  Gauge
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

interface SidebarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

export function Sidebar({ currentView, setCurrentView, isCollapsed, setIsCollapsed }: SidebarProps) {
  const { isAdmin, toggleRole } = useAppContext();
  const [hovering, setHovering] = useState(false);
  // isCollapsed = kalıcı pin durumu; isOpen = anlık görsel durum (hover ile geçici genişler)
  const isOpen = !isCollapsed || hovering;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { id: 'daily-log', label: 'Daily Log', icon: CalendarDays, show: true },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy, show: !isAdmin },
    { id: 'team', label: 'Team Performance', icon: Users, show: isAdmin },
    { id: 'ranking', label: 'Takım Sıralaması', icon: Crown, show: true },
    { id: 'leader-dashboard', label: 'Lider Dashboard', icon: Gauge, show: isAdmin },
    { id: 'workload', label: 'İş Yükü', icon: Scale, show: isAdmin },
    { id: 'workspaces', label: 'Workspaces', icon: Briefcase, show: true },
    { id: 'inbox', label: 'Inbox', icon: Inbox, show: true },
    { id: 'image-editor', label: 'Image Editor', icon: ImageIcon, show: true },
    { id: 'settings', label: 'Settings', icon: Settings, show: true },
  ].filter(item => item.show);

  return (
    <div
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      className={cn(
        "bg-white border-r border-slate-200 h-full flex flex-col transition-all duration-300 ease-in-out relative",
        isOpen ? "w-64" : "w-20"
      )}
    >
      <div className="p-6 flex items-center justify-between">
        {isOpen && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-white font-bold text-xl">
              P
            </div>
            <span className="font-bold text-xl text-slate-800 tracking-tight">ProTrack</span>
          </div>
        )}
        {!isOpen && (
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-white font-bold text-xl mx-auto">
            P
          </div>
        )}
      </div>

      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-8 bg-white border border-slate-200 rounded-full p-1 text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-colors shadow-sm z-10"
      >
        {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>

      <div className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4 px-2">
          {isOpen ? 'Main Menu' : 'Menu'}
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group",
                isActive
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
              title={!isOpen ? item.label : undefined}
            >
              <Icon
                size={20}
                className={cn(
                  "transition-colors",
                  isActive ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600"
                )}
              />
              {isOpen && <span>{item.label}</span>}
              {isActive && isOpen && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-600" />
              )}
            </button>
          );
        })}
      </div>

      <div className="p-4 border-t border-slate-200 space-y-2">
        <Link
          href="/workspaces"
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group text-slate-600 hover:bg-slate-100",
            !isOpen && "justify-center"
          )}
          title={!isOpen ? "Back to Zenteam" : undefined}
        >
          <ChevronLeft size={20} className="text-slate-400 group-hover:text-slate-600" />
          {isOpen && <span className="font-medium text-sm">Back to Zenteam</span>}
        </Link>

        <button
          onClick={toggleRole}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group",
            isAdmin ? "bg-amber-50 text-amber-700 hover:bg-amber-100" : "bg-slate-50 text-slate-700 hover:bg-slate-100",
            !isOpen && "justify-center"
          )}
          title={!isOpen ? (isAdmin ? "Switch to Employee" : "Switch to Admin") : undefined}
        >
          {isAdmin ? (
            <ShieldAlert size={20} className="text-amber-500" />
          ) : (
            <UserCircle size={20} className="text-slate-500" />
          )}
          {isOpen && <span className="font-medium text-sm">{isAdmin ? 'Admin View' : 'Employee View'}</span>}
        </button>

        <button className={cn(
          "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-600 hover:bg-red-50 hover:text-red-600 transition-all duration-200 group",
          !isOpen && "justify-center"
        )}>
          <LogOut size={20} className="text-slate-400 group-hover:text-red-500 transition-colors" />
          {isOpen && <span>Log Out</span>}
        </button>
      </div>
    </div>
  );
}
