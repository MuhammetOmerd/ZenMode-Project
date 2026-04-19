import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Search, Bell, Plus, CheckCircle, AlertTriangle, Info, Clock, Bot, X, MessageSquare } from 'lucide-react';
import { useAppContext, Notification } from '@/components/daily-evaluation/context/AppContext';

interface TopbarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
}

export function Topbar({ currentView, setCurrentView }: TopbarProps) {
  const { user, notifications, setActiveModal, markNotificationRead, workspaces, activeWorkspaceId, setActiveWorkspaceId, setActiveWorkspaceTab } = useAppContext();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showChatSelector, setShowChatSelector] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const chatSelectorRef = useRef<HTMLDivElement>(null);
  
  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (chatSelectorRef.current && !chatSelectorRef.current.contains(event.target as Node)) {
        setShowChatSelector(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle size={16} className="text-emerald-500" />;
      case 'warning': return <AlertTriangle size={16} className="text-amber-500" />;
      default: return <Info size={16} className="text-blue-500" />;
    }
  };

  const handleNotificationClick = (notification: Notification) => {
    markNotificationRead(notification.id);
    setSelectedNotification(notification);
    setShowNotifications(false);
  };

  const getViewTitle = () => {
    switch (currentView) {
      case 'dashboard': return 'Dashboard Overview';
      case 'daily-log': return 'Daily Activity Log';
      case 'leaderboard': return 'Company Leaderboard';
      case 'team': return 'Team Performance';
      case 'workspaces': return 'My Workspaces';
      case 'inbox': return 'Inbox & Notifications';
      case 'settings': return 'Account Settings';
      case 'profile': return 'My Profile';
      default: return 'Dashboard';
    }
  };

  const activeWorkspace = activeWorkspaceId ? workspaces.find(w => w.id === activeWorkspaceId) : null;

  return (
    <div className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-10">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">{getViewTitle()}</h1>
          {currentView === 'workspaces' && activeWorkspace && (
            <>
              <span className="text-slate-300 text-2xl font-light">/</span>
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-lg ${activeWorkspace.color} flex items-center justify-center text-white shadow-sm text-xs font-bold`}>
                  {activeWorkspace.name.charAt(0)}
                </div>
                <span className="text-xl font-bold text-slate-700">{activeWorkspace.name}</span>
              </div>
            </>
          )}
        </div>
        <p className="text-sm text-slate-500 font-medium mt-0.5">Welcome back, {user.name.split(' ')[0]}! Here's what's happening today.</p>
      </div>

      <div className="flex items-center gap-6">
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search tasks, projects..." 
            className="pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 w-64 transition-all"
          />
        </div>

        <button 
          onClick={() => setActiveModal('task')}
          className="bg-violet-600 hover:bg-violet-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors shadow-sm shadow-violet-200"
        >
          <Plus size={18} />
          <span className="hidden sm:inline">New Task</span>
        </button>

        <div className="flex items-center gap-4 border-l border-slate-200 pl-6">
          <div className="relative" ref={chatSelectorRef}>
            <button 
              onClick={() => setShowChatSelector(!showChatSelector)}
              className="relative p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
              title="Workspace Chats"
            >
              <MessageSquare size={20} />
            </button>

            {showChatSelector && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden flex flex-col">
                <div className="p-5 border-b border-slate-100 bg-white">
                  <h3 className="font-bold text-slate-800 text-base">Workspace Chats</h3>
                </div>
                <div className="max-h-[320px] overflow-y-auto custom-scrollbar p-2">
                  {workspaces.map(ws => (
                    <button
                      key={ws.id}
                      onClick={() => {
                        setShowChatSelector(false);
                        setActiveWorkspaceId(ws.id);
                        setActiveWorkspaceTab('Chat');
                        setCurrentView('workspaces');
                      }}
                      className="w-full text-left p-3 rounded-xl hover:bg-slate-50 transition-colors flex items-center gap-4 group"
                    >
                      <div className={`w-10 h-10 rounded-xl ${ws.color} flex items-center justify-center text-white font-bold text-sm shadow-sm flex-shrink-0`}>
                        {ws.name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-800 truncate">{ws.name}</p>
                          {ws.name === 'Sales Dept' && (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold border border-white shadow-sm flex-shrink-0">
                              +8
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">{ws.members} members</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="relative" ref={notificationRef}>
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition-colors"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                  <h3 className="font-bold text-slate-800">Notifications</h3>
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md">{unreadCount} New</span>
                </div>
                
                <div className="max-h-80 overflow-y-auto">
                  {notifications.slice(0, 3).map(notification => (
                    <div 
                      key={notification.id} 
                      onClick={() => handleNotificationClick(notification)}
                      className={`p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors flex gap-3 cursor-pointer ${!notification.read ? 'bg-blue-50/30' : ''}`}
                    >
                      <div className="mt-1">
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 mb-1">{notification.sender}</h4>
                        <p className="text-xs text-slate-600 leading-relaxed mb-2">{notification.content}</p>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          <Clock size={10} />
                          {notification.time}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 border-t border-slate-100 bg-slate-50/50">
                  <button 
                    onClick={() => {
                      setCurrentView('inbox');
                      setShowNotifications(false);
                    }}
                    className="w-full py-2 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors text-center"
                  >
                    Tümünü Gör
                  </button>
                </div>
              </div>
            )}
          </div>
          
          <button 
            onClick={() => setCurrentView('profile')}
            className="flex items-center gap-3 hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
          >
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-slate-700">{user.name}</div>
              <div className="text-xs text-slate-500 font-medium">{user.role}</div>
            </div>
            <Image
              src={user.avatar}
              alt="Profile"
              width={40}
              height={40}
              className="w-10 h-10 rounded-full border-2 border-white shadow-sm object-cover"
              unoptimized
            />
          </button>
        </div>
      </div>

      {/* AI Notification Summary Sidebar */}
      {selectedNotification && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/20 backdrop-blur-sm">
          <div className="w-96 bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Bot className="text-blue-600" size={20} />
                <h2 className="font-bold text-slate-800">AI Summary</h2>
              </div>
              <button 
                onClick={() => setSelectedNotification(null)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Original Message</h3>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-700">
                  <span className="font-bold">{selectedNotification.sender}:</span> {selectedNotification.content}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">AI Analysis</h3>
                <div className="space-y-4">
                  <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                    <h4 className="font-bold text-slate-800 text-sm mb-1">Key Takeaway</h4>
                    <p className="text-sm text-slate-600">
                      {selectedNotification.type === 'task' ? 'You have been assigned a new task that requires your attention.' :
                       selectedNotification.type === 'message' ? 'A team member has left feedback for you to review.' :
                       selectedNotification.type === 'success' ? 'Your recent work has been approved.' :
                       'There is an update regarding your workflow.'}
                    </p>
                  </div>
                  
                  <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
                    <h4 className="font-bold text-slate-800 text-sm mb-2">Suggested Actions</h4>
                    <ul className="space-y-2">
                      <li className="flex items-center gap-2 text-sm text-slate-600">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                        Acknowledge the notification
                      </li>
                      {selectedNotification.type === 'task' && (
                        <li className="flex items-center gap-2 text-sm text-slate-600">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                          Review the task details in your workspace
                        </li>
                      )}
                      {selectedNotification.action && (
                        <li className="flex items-center gap-2 text-sm text-slate-600">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                          Click "{selectedNotification.action}" to proceed
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50/50">
              <button 
                onClick={() => setSelectedNotification(null)}
                className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
