import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Plus, MoreVertical, CheckCircle, Circle, Play, Square, Edit2, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function DailyLogView() {
  const { logs, setLogs, setActiveModal, setModalData, deleteLog } = useAppContext();
  const [activeLogId, setActiveLogId] = useState<number | null>(null);

  // Timer logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeLogId !== null) {
      interval = setInterval(() => {
        setLogs(prevLogs => prevLogs.map(log => {
          if (log.id === activeLogId) {
            const newDurationMs = log.durationMs + 60000; // add 1 minute
            const hours = Math.floor(newDurationMs / 3600000);
            const minutes = Math.floor((newDurationMs % 3600000) / 60000);
            const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
            return { ...log, durationMs: newDurationMs, duration: durationStr };
          }
          return log;
        }));
      }, 60000); // Update every minute
    }
    return () => clearInterval(interval);
  }, [activeLogId, setLogs]);

  const toggleStatus = (id: number) => {
    setLogs(logs.map(log => {
      if (log.id === id) {
        const newStatus = log.status === 'completed' ? 'pending' : 'completed';
        if (newStatus === 'completed' && activeLogId === id) setActiveLogId(null);
        return { ...log, status: newStatus };
      }
      return log;
    }));
  };

  const toggleActive = (id: number) => {
    if (activeLogId === id) {
      setActiveLogId(null);
      setLogs(logs.map(log => log.id === id ? { ...log, status: 'pending' } : log));
    } else {
      setActiveLogId(id);
      setLogs(logs.map(log => log.id === id ? { ...log, status: 'in-progress' } : log));
    }
  };

  const handleEdit = (log: any) => {
    setModalData(log);
    setActiveModal('log');
  };

  const handleAdd = () => {
    setModalData(null);
    setActiveModal('log');
  };

  const handleAIFeedback = (log: any) => {
    setModalData({
      original: log.title,
      draft: log.title,
      onUpdate: (newTitle: string) => {
        setLogs(logs.map(l => l.id === log.id ? { ...l, title: newTitle } : l));
      }
    });
    setActiveModal('ai-feedback');
  };

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6">
      {/* Main Log Area */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-100 flex flex-col overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm text-indigo-600">
              <Calendar size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Today's Log</h2>
              <p className="text-sm text-slate-500 font-medium">Thursday, October 26, 2023</p>
            </div>
          </div>
          <button 
            onClick={handleAdd}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors shadow-sm"
          >
            <Plus size={18} />
            Add Entry
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {logs.map((log) => (
            <div 
              key={log.id} 
              className={cn(
                "group flex items-center gap-4 p-4 rounded-xl border transition-all duration-200",
                log.status === 'completed' ? "bg-slate-50 border-slate-100 opacity-75" :
                log.id === activeLogId ? "bg-indigo-50/50 border-indigo-200 shadow-sm ring-1 ring-indigo-500/20" :
                "bg-white border-slate-200 hover:border-indigo-300 hover:shadow-sm"
              )}
            >
              <button 
                onClick={() => toggleStatus(log.id)}
                className={cn(
                  "flex-shrink-0 transition-colors",
                  log.status === 'completed' ? "text-emerald-500" : "text-slate-300 hover:text-indigo-500"
                )}
              >
                {log.status === 'completed' ? <CheckCircle size={24} /> : <Circle size={24} />}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className={cn(
                    "font-semibold truncate cursor-pointer hover:text-indigo-600 transition-colors",
                    log.status === 'completed' ? "text-slate-500 line-through" : "text-slate-800"
                  )}
                  onClick={() => handleAIFeedback(log)}
                  title="Click for AI Feedback"
                  >
                    {log.title}
                  </h4>
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                    log.type === 'meeting' ? "bg-purple-100 text-purple-700" :
                    log.type === 'break' ? "bg-amber-100 text-amber-700" :
                    "bg-blue-100 text-blue-700"
                  )}>
                    {log.type}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
                  <span className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-400"></div>
                    {log.project}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    {log.time}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className={cn(
                    "font-mono font-bold text-sm",
                    log.id === activeLogId ? "text-indigo-600" : "text-slate-700"
                  )}>
                    {log.duration}
                  </div>
                  {log.id === activeLogId && (
                    <div className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider animate-pulse">
                      Tracking
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {log.status !== 'completed' && (
                    <button 
                      onClick={() => toggleActive(log.id)}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        log.id === activeLogId 
                          ? "bg-rose-100 text-rose-600 hover:bg-rose-200" 
                          : "bg-indigo-100 text-indigo-600 hover:bg-indigo-200"
                      )}
                    >
                      {log.id === activeLogId ? <Square size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                    </button>
                  )}
                  <div className="relative group/menu">
                    <button className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
                      <MoreVertical size={16} />
                    </button>
                    <div className="absolute right-0 mt-1 w-32 bg-white rounded-xl shadow-lg border border-slate-100 opacity-0 invisible group-hover/menu:opacity-100 group-hover/menu:visible transition-all z-10">
                      <button onClick={() => handleEdit(log)} className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2 rounded-t-xl">
                        <Edit2 size={14} /> Edit
                      </button>
                      <button onClick={() => deleteLog(log.id)} className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 flex items-center gap-2 rounded-b-xl">
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sidebar Stats */}
      <div className="w-full lg:w-80 space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">Daily Summary</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-500 font-medium">Total Tracked</span>
                <span className="font-bold text-slate-800">4h 15m</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2">
                <div className="bg-indigo-500 h-2 rounded-full" style={{ width: '55%' }}></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-500 font-medium">Productivity</span>
                <span className="font-bold text-slate-800">82%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2">
                <div className="bg-emerald-500 h-2 rounded-full" style={{ width: '82%' }}></div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">Time Distribution</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                <span className="text-sm text-slate-600 font-medium">Deep Work</span>
              </div>
              <span className="text-sm font-bold text-slate-800">2h 30m</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                <span className="text-sm text-slate-600 font-medium">Meetings</span>
              </div>
              <span className="text-sm font-bold text-slate-800">1h 15m</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                <span className="text-sm text-slate-600 font-medium">Breaks</span>
              </div>
              <span className="text-sm font-bold text-slate-800">30m</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
