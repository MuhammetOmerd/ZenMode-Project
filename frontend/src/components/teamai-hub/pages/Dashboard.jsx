'use client'
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../components/Toast';
import { MoreHorizontal, MessageSquare, Paperclip, BrainCircuit, CheckCircle2, Zap, Plus, AlertTriangle, ArrowUpRight, Activity, ShieldAlert, Network, Clock, Loader2, Trash2, ArrowRight, ArrowUp, ArrowDown, Minus, SortAsc, Search } from 'lucide-react';
import { useMultiApi } from '../hooks/useApi';
import { tasksApi, dashboardApi, exportApi } from '../lib/api';
import NewTaskModal from '../components/NewTaskModal';
import TaskDetailModal from '../components/TaskDetailModal';

// ─── CountUp Animation Hook ───────────────────────────────────
function useCountUp(target, duration = 1200) {
  const [count, setCount] = useState(0);
  const numTarget = typeof target === 'string' ? parseFloat(target.replace(/[^0-9.]/g, '')) : target;

  useEffect(() => {
    if (isNaN(numTarget) || numTarget === 0) { setCount(0); return; }
    let start = 0;
    const startTime = performance.now();
    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setCount(Math.round(eased * numTarget));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [numTarget, duration]);

  return count;
}

function CountUpValue({ value, suffix = '' }) {
  const num = useCountUp(value);
  return <>{num}{suffix}</>;
}

// ─── Dropdown Menu Component ──────────────────────────────────
function DropdownMenu({ items, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    function h(e) { if (ref.current && !ref.current.contains(e.target)) onClose(); }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);

  return (
    <div ref={ref} className="absolute right-0 top-full mt-1 bg-[#111827] border border-slate-700 rounded-xl shadow-lg py-1 z-30 min-w-[160px] animate-in fade-in zoom-in-95 duration-150">
      {items.map((item, i) => (
        <button
          key={i}
          onClick={(e) => { e.stopPropagation(); item.onClick(); onClose(); }}
          className={`w-full flex items-center gap-2 px-3 py-2 text-[12px] font-medium transition-colors ${item.danger ? 'text-red-600 hover:bg-red-500/100/10' : 'text-slate-300 hover:bg-slate-800'
            }`}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default function Dashboard({ setCurrentPage }) {
  const { showToast } = useToast();
  const { data, loading, error, refetch } = useMultiApi({
    columns: tasksApi.getColumns,
    tasks: tasksApi.getAll,
    summary: dashboardApi.getSummary,
  });

  const columns = data.columns || [];
  const allTasks = data.tasks || [];

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [isTeamDropdownOpen, setIsTeamDropdownOpen] = useState(false);
  const tasks = searchQuery.trim()
    ? allTasks.filter(t =>
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
    )
    : allTasks;

  const summary = data.summary;

  // New Task Modal state
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [defaultColumnId, setDefaultColumnId] = useState(undefined);
  // Task Detail Modal state
  const [selectedTask, setSelectedTask] = useState(null);
  // Dropdown states
  const [openColMenu, setOpenColMenu] = useState(null);
  const [openTaskMenu, setOpenTaskMenu] = useState(null);
  // Sort state per column
  const [colSorts, setColSorts] = useState({});

  const openNewTask = (columnId) => {
    setDefaultColumnId(columnId);
    setIsNewTaskOpen(true);
  };

  const handleDeleteTask = async (taskId) => {
    try { await tasksApi.delete(taskId); refetch(); } catch { }
  };

  const handleExportDashboard = async () => {
    try {
      await exportApi.downloadDashboard();
      showToast('Rapor indirildi.', 'success');
    } catch {
      showToast('Dışa aktarma hatası.', 'error');
    }
  };

  const handleMoveTask = async (taskId, columnId) => {
    try { await tasksApi.move(taskId, columnId); refetch(); } catch { }
  };

  const handleChangePriority = async (taskId, priority) => {
    try { await tasksApi.update(taskId, { priority }); refetch(); } catch { }
  };

  const sortTasks = (columnTasks, colId) => {
    const sort = colSorts[colId];
    if (!sort) return columnTasks;
    const sorted = [...columnTasks];
    if (sort === 'date-new') sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (sort === 'date-old') sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    if (sort === 'priority') { const p = { high: 0, medium: 1, low: 2 }; sorted.sort((a, b) => (p[a.priority] ?? 1) - (p[b.priority] ?? 1)); }
    if (sort === 'points') sorted.sort((a, b) => b.points - a.points);
    return sorted;
  };

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        {/* Skeleton top summaries */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 shrink-0">
          {[0,1,2].map(i => (
            <div key={i} className="bg-[#111827] p-4 rounded-2xl border border-slate-700/50">
              <div className="flex items-center gap-4">
                <div className="skeleton w-10 h-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3 w-24" />
                  <div className="skeleton h-5 w-16" />
                </div>
              </div>
            </div>
          ))}
        </div>
        {/* Skeleton kanban */}
        <div className="flex gap-4 flex-1">
          {[0,1,2,3].map(i => (
            <div key={i} className="w-[320px] shrink-0 bg-[#0d1321] rounded-2xl border border-slate-700/40 p-3">
              <div className="skeleton h-4 w-28 mb-4" />
              {[0,1].map(j => (
                <div key={j} className="bg-[#111827] rounded-xl p-3.5 mb-3 border border-slate-700/50">
                  <div className="skeleton h-3 w-20 mb-3" />
                  <div className="skeleton h-4 w-full mb-2" />
                  <div className="skeleton h-3 w-3/4" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-slate-400 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-slate-500 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="h-full flex flex-col"
    >

      {/* Top Summaries Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 shrink-0">
        {/* Health Matrix Summary */}
        <div className="bg-[#111827] p-4 rounded-2xl border border-slate-700/50 shadow-lg shadow-black/20 flex items-center justify-between group cursor-pointer hover:border-emerald-300 transition-colors" onClick={() => setCurrentPage('health-matrix')}>
          <div className="flex items-center gap-4">
            <div className="bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20 text-emerald-600">
              <Activity size={20} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Sağlık Matrisi</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-slate-50">{summary?.health?.score ? <CountUpValue value={summary.health.score} /> : '—'}</span>
                <span className="text-[11px] font-medium text-emerald-500">{summary?.health?.trend ? `+${summary.health.trend}` : ''}</span>
              </div>
            </div>
          </div>
          <button className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-emerald-500/100/10 group-hover:text-emerald-600 transition-colors">
            <ArrowUpRight size={16} />
          </button>
        </div>

        {/* Workflow Summary */}
        <div className="bg-[#111827] p-4 rounded-2xl border border-slate-700/50 shadow-lg shadow-black/20 flex items-center justify-between group cursor-pointer hover:border-blue-300 transition-colors" onClick={() => setCurrentPage('workflow')}>
          <div className="flex items-center gap-4">
            <div className="bg-blue-500/10 p-2.5 rounded-xl border border-blue-500/20 text-blue-600">
              <Network size={20} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">İş Akışı & Bağımlılık</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-slate-50">{summary?.bottlenecks?.count !== undefined ? <CountUpValue value={summary.bottlenecks.count} /> : '—'}</span>
                <span className="text-[11px] font-medium text-red-500">Kritik Darboğaz</span>
              </div>
            </div>
          </div>
          <button className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-blue-500/100/10 group-hover:text-blue-600 transition-colors">
            <ArrowUpRight size={16} />
          </button>
        </div>

        {/* Risk Summary */}
        <div className="bg-[#111827] p-4 rounded-2xl border border-slate-700/50 shadow-lg shadow-black/20 flex items-center justify-between group cursor-pointer hover:border-amber-300 transition-colors" onClick={() => setCurrentPage('risk-dashboard')}>
          <div className="flex items-center gap-4">
            <div className="bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20 text-amber-600">
              <ShieldAlert size={20} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Risk Simülasyonu</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-slate-50">{summary?.risk?.confidence ? `%${summary.risk.confidence.replace('%', '')}` : '—'}</span>
                <span className="text-[11px] font-medium text-slate-400">Güven Skoru</span>
              </div>
            </div>
          </div>
          <button className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-amber-500/10 group-hover:text-amber-600 transition-colors">
            <ArrowUpRight size={16} />
          </button>
        </div>
      </div>

      {/* Kanban Board Header */}
      <div className="flex justify-between items-end mb-4 shrink-0 px-1">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-50 mb-1">Ana Görev Panosu</h2>
          <p className="text-slate-400 text-[13px]">Yapay zeka destekli akıllı görev yönetimi ve önceliklendirme</p>
        </div>
        <div className="flex gap-2 items-center">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Görev ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-[#1e293b] border border-transparent rounded-lg text-[12px] text-slate-50 placeholder:text-slate-500 focus:outline-none focus:bg-[#111827] focus:border-slate-700 focus:ring-2 focus:ring-blue-500 transition-all w-44"
            />
          </div>
          <div className="relative">
            <div
              onClick={() => setIsTeamDropdownOpen(!isTeamDropdownOpen)}
              className="flex -space-x-2 mr-4 cursor-pointer hover:opacity-80 transition-opacity"
            >
              <img src="https://i.pravatar.cc/150?u=dev1" className="w-8 h-8 rounded-full border-2 border-[#111827]" alt="User" />
              <img src="https://i.pravatar.cc/150?u=dev2" className="w-8 h-8 rounded-full border-2 border-[#111827]" alt="User" />
              <img src="https://i.pravatar.cc/150?u=dev3" className="w-8 h-8 rounded-full border-2 border-[#111827]" alt="User" />
              <div className="w-8 h-8 rounded-full border-2 border-[#111827] bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-400">+2</div>
            </div>

            {isTeamDropdownOpen && (
              <DropdownMenu
                onClose={() => setIsTeamDropdownOpen(false)}
                items={[
                  { label: 'Ahmet Yılmaz (Frontend)', onClick: () => { } },
                  { label: 'Ayşe Kaya (Backend)', onClick: () => { } },
                  { label: 'Mehmet Demir (Designer)', onClick: () => { } },
                  { label: 'Zeynep Çelik (PM)', onClick: () => { } },
                  { label: 'Can Aslan (QA)', onClick: () => { } },
                  { label: 'Takımı Yönet...', icon: <ArrowRight size={13} />, onClick: () => setCurrentPage('team') }
                ]}
              />
            )}
          </div>
          <button onClick={() => openNewTask()} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-700 transition-all shadow-sm ring-1 ring-blue-500/30">
            <Plus size={14} /> Yeni Görev
          </button>
        </div>
      </div>

      {/* Search indicator */}
      {searchQuery.trim() && (
        <div className="flex items-center gap-2 mb-3 px-1">
          <span className="text-[12px] text-slate-400">
            <span className="font-semibold text-slate-300">{tasks.length}</span> sonuç bulundu: "{searchQuery}"
          </span>
          <button onClick={() => setSearchQuery('')} className="text-[11px] text-blue-600 hover:underline font-medium">Temizle</button>
        </div>
      )}

      {/* Kanban Board Area */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
        <div className="flex gap-4 h-full min-w-max px-1">
          {columns.map(col => {
            const colTasks = sortTasks(tasks.filter(t => t.column_id === col.id), col.id);
            return (
              <div
                key={col.id}
                className="w-[320px] shrink-0 flex flex-col bg-[#0d1321] rounded-2xl border border-slate-700/40 p-3 transition-colors"
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-blue-500/50'); }}
                onDragLeave={(e) => { e.currentTarget.classList.remove('border-blue-500/50'); }}
                onDrop={async (e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove('border-blue-500/50');
                  const taskId = e.dataTransfer.getData('taskId');
                  if (!taskId) return;
                  const task = allTasks.find(t => t.id === taskId);
                  if (task && task.column_id !== col.id) {
                    await handleMoveTask(taskId, col.id);
                    showToast('Görev başarıyla taşındı.', 'success');
                  }
                }}
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-slate-50">{col.title}</h3>
                    <span className="text-[11px] font-medium text-slate-400 bg-[#111827] px-2 py-0.5 rounded-full border border-slate-700/50 shadow-sm">
                      {colTasks.length}
                    </span>
                  </div>
                  <div className="relative">
                    <button
                      onClick={(e) => { e.stopPropagation(); setOpenColMenu(openColMenu === col.id ? null : col.id); }}
                      className="text-slate-500 hover:text-slate-50 transition-colors p-1 hover:bg-slate-700 rounded-md"
                    >
                      <MoreHorizontal size={16} />
                    </button>
                    {openColMenu === col.id && (
                      <DropdownMenu
                        onClose={() => setOpenColMenu(null)}
                        items={[
                          { label: 'En Yeni Önce', icon: <SortAsc size={13} />, onClick: () => setColSorts(p => ({ ...p, [col.id]: 'date-new' })) },
                          { label: 'En Eski Önce', icon: <SortAsc size={13} className="rotate-180" />, onClick: () => setColSorts(p => ({ ...p, [col.id]: 'date-old' })) },
                          { label: 'Önceliğe Göre', icon: <ArrowUp size={13} />, onClick: () => setColSorts(p => ({ ...p, [col.id]: 'priority' })) },
                          { label: 'Puana Göre', icon: <Zap size={13} />, onClick: () => setColSorts(p => ({ ...p, [col.id]: 'points' })) },
                          { label: 'Sıralamayı Sıfırla', icon: <Minus size={13} />, onClick: () => setColSorts(p => { const n = { ...p }; delete n[col.id]; return n; }) },
                        ]}
                      />
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                  {colTasks.map((task, taskIdx) => (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: taskIdx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      layout
                      onClick={() => setSelectedTask(task)}
                      draggable={true}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('taskId', task.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      className="bg-[#111827] border border-slate-700/50 rounded-xl p-3.5 shadow-lg shadow-black/20 hover:shadow-xl shadow-black/30 hover:border-slate-600 transition-all cursor-grab active:cursor-grabbing group"
                    >
                      <div className="flex justify-between items-start mb-2.5">
                        <div className="flex gap-1.5 flex-wrap">
                          {task.tags.map(tag => (
                            <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700/40">
                              {tag}
                            </span>
                          ))}
                          {task.priority === 'high' && (
                            <span className="text-[10px] font-semibold uppercase tracking-wider bg-red-500/10 text-red-600 px-1.5 py-0.5 rounded border border-red-500/20 flex items-center gap-1">
                              <AlertTriangle size={10} /> Yüksek
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <button
                            onClick={(e) => { e.stopPropagation(); setOpenTaskMenu(openTaskMenu === task.id ? null : task.id); }}
                            className="text-slate-500 hover:text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <MoreHorizontal size={14} />
                          </button>
                          {openTaskMenu === task.id && (
                            <DropdownMenu
                              onClose={() => setOpenTaskMenu(null)}
                              items={[
                                ...columns.filter(c => c.id !== task.column_id).map(c => ({
                                  label: `→ ${c.title}`,
                                  icon: <ArrowRight size={13} />,
                                  onClick: () => handleMoveTask(task.id, c.id),
                                })),
                                { label: 'Düşük Öncelik', icon: <ArrowDown size={13} className="text-blue-500" />, onClick: () => handleChangePriority(task.id, 'low') },
                                { label: 'Orta Öncelik', icon: <Minus size={13} className="text-amber-500" />, onClick: () => handleChangePriority(task.id, 'medium') },
                                { label: 'Yüksek Öncelik', icon: <ArrowUp size={13} className="text-red-500" />, onClick: () => handleChangePriority(task.id, 'high') },
                                { label: 'Sil', icon: <Trash2 size={13} />, onClick: () => handleDeleteTask(task.id), danger: true },
                              ]}
                            />
                          )}
                        </div>
                      </div>

                      <h4 className="font-semibold text-[13px] text-slate-50 mb-3 leading-snug group-hover:text-blue-600 transition-colors">{task.title}</h4>

                      {task.progress !== null && task.progress !== undefined && (
                        <div className="mb-3">
                          <div className="flex justify-between text-[11px] font-medium text-slate-400 mb-1.5">
                            <span className="flex items-center gap-1"><Clock size={12} /> İlerleme</span>
                            <span className="text-slate-50">{task.progress}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-[#0a0f1e] border border-slate-700/50 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-600 rounded-full animate-progress" style={{ width: `${task.progress}%` }}></div>
                          </div>
                        </div>
                      )}

                      {task.ai_suggestion && (
                        <div className="mb-3 p-2 bg-blue-500/5 border border-blue-500/20 rounded-lg flex items-start gap-2">
                          <BrainCircuit size={14} className="text-blue-500 mt-0.5 shrink-0" />
                          <p className="text-[11px] text-blue-300 leading-relaxed">{task.ai_suggestion}</p>
                        </div>
                      )}

                      {task.ai_warning && (
                        <div className="mb-3 p-2 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-2">
                          <AlertTriangle size={14} className="text-red-500 mt-0.5 shrink-0" />
                          <p className="text-[11px] text-red-300 leading-relaxed">{task.ai_warning}</p>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-700/50">
                        <div className="flex items-center gap-2">
                          <img src={task.assignee_avatar} alt="Assignee" className="w-6 h-6 rounded-full border border-slate-700" />
                          <span className="text-[11px] font-semibold text-slate-400 bg-slate-800 border border-slate-700/50 px-1.5 py-0.5 rounded flex items-center gap-1 shadow-sm">
                            <Zap size={10} className="fill-amber-400 text-amber-400" /> {task.points}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-500">
                          {task.comments_count > 0 && (
                            <div className="flex items-center gap-1 text-[11px] font-medium hover:text-slate-400 transition-colors">
                              <MessageSquare size={14} strokeWidth={1.5} /> <span>{task.comments_count}</span>
                            </div>
                          )}
                          {task.attachments_count > 0 && (
                            <div className="flex items-center gap-1 text-[11px] font-medium hover:text-slate-400 transition-colors">
                              <Paperclip size={14} strokeWidth={1.5} /> <span>{task.attachments_count}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  {col.id === 'done' && tasks.filter(t => t.column_id === 'done').length > 3 && (
                    <div className="bg-slate-800/50 border border-slate-700/50 border-dashed rounded-xl p-2.5 flex items-center justify-center text-slate-500 gap-2 hover:bg-slate-800 hover:text-slate-400 transition-colors cursor-pointer">
                      <CheckCircle2 size={14} />
                      <span className="text-[12px] font-medium">{tasks.filter(t => t.column_id === 'done').length - 3} görev daha gizlendi</span>
                    </div>
                  )}
                </div>

                <button onClick={() => openNewTask(col.id)} className="mt-2 flex items-center justify-center gap-2 p-2 text-[12px] font-medium text-slate-400 hover:text-slate-50 hover:bg-slate-700 rounded-xl transition-all border border-transparent">
                  <Plus size={14} /> Görev Ekle
                </button>
              </div>
            );
          })}
        </div>
      </div>
      {/* New Task Modal */}
      <NewTaskModal
        isOpen={isNewTaskOpen}
        onClose={() => setIsNewTaskOpen(false)}
        onTaskCreated={() => refetch()}
        columns={columns}
        defaultColumnId={defaultColumnId}
      />
      {/* Task Detail Modal */}
      <TaskDetailModal
        task={selectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        onUpdated={() => { setSelectedTask(null); refetch(); }}
        columns={columns}
      />
    </motion.div>
  );
}
