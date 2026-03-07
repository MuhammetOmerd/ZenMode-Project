import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MoreHorizontal, MessageSquare, Paperclip, BrainCircuit, CheckCircle2, Zap, Plus, AlertTriangle, ArrowUpRight, Activity, ShieldAlert, Network, Clock, Loader2, Trash2, ArrowRight, ArrowUp, ArrowDown, Minus, SortAsc, Search } from 'lucide-react';
import { PageId } from '../App';
import { useMultiApi } from '../hooks/useApi';
import { tasksApi, dashboardApi, type Task, type Column } from '../lib/api';
import NewTaskModal from '../components/NewTaskModal';
import TaskDetailModal from '../components/TaskDetailModal';

interface DashboardProps {
  setCurrentPage: (page: PageId) => void;
}

// ─── Dropdown Menu Component ──────────────────────────────────
function DropdownMenu({ items, onClose }: { items: { label: string; icon?: React.ReactNode; onClick: () => void; danger?: boolean }[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function h(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);

  return (
    <div ref={ref} className="absolute right-0 top-full mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg py-1 z-30 min-w-[160px] animate-in fade-in zoom-in-95 duration-150">
      {items.map((item, i) => (
        <button
          key={i}
          onClick={(e) => { e.stopPropagation(); item.onClick(); onClose(); }}
          className={`w-full flex items-center gap-2 px-3 py-2 text-[12px] font-medium transition-colors ${item.danger ? 'text-red-600 hover:bg-red-50' : 'text-zinc-700 hover:bg-zinc-50'
            }`}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default function Dashboard({ setCurrentPage }: DashboardProps) {
  const router = useRouter();
  const { data, loading, error, refetch } = useMultiApi({
    columns: tasksApi.getColumns,
    tasks: tasksApi.getAll,
    summary: dashboardApi.getSummary,
  });

  const columns: Column[] = data.columns || [];
  const allTasks: Task[] = data.tasks || [];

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
  const [defaultColumnId, setDefaultColumnId] = useState<string | undefined>(undefined);
  // Task Detail Modal state
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  // Dropdown states
  const [openColMenu, setOpenColMenu] = useState<string | null>(null);
  const [openTaskMenu, setOpenTaskMenu] = useState<string | null>(null);
  // Sort state per column
  const [colSorts, setColSorts] = useState<Record<string, string>>({});

  const openNewTask = (columnId?: string) => {
    setDefaultColumnId(columnId);
    setIsNewTaskOpen(true);
  };

  const handleDeleteTask = async (taskId: string) => {
    try { await tasksApi.delete(taskId); refetch(); } catch { }
  };

  const handleMoveTask = async (taskId: string, columnId: string) => {
    try { await tasksApi.move(taskId, columnId); refetch(); } catch { }
  };

  const handleChangePriority = async (taskId: string, priority: string) => {
    try { await tasksApi.update(taskId, { priority } as any); refetch(); } catch { }
  };

  const sortTasks = (columnTasks: Task[], colId: string) => {
    const sort = colSorts[colId];
    if (!sort) return columnTasks;
    const sorted = [...columnTasks];
    if (sort === 'date-new') sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (sort === 'date-old') sorted.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    if (sort === 'priority') { const p: Record<string, number> = { high: 0, medium: 1, low: 2 }; sorted.sort((a, b) => (p[a.priority] ?? 1) - (p[b.priority] ?? 1)); }
    if (sort === 'points') sorted.sort((a, b) => b.points - a.points);
    return sorted;
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="animate-spin text-zinc-400" size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-zinc-500 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-zinc-400 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* Top Summaries Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 shrink-0">
        {/* Health Matrix Summary */}
        <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center justify-between group cursor-pointer hover:border-emerald-300 transition-colors" onClick={() => router.push('/health-matrix')}>
          <div className="flex items-center gap-4">
            <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-100 text-emerald-600">
              <Activity size={20} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">Sağlık Matrisi</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-zinc-900">{summary?.health?.score ?? '—'}</span>
                <span className="text-[11px] font-medium text-emerald-500">{summary?.health?.trend ? `+${summary.health.trend}` : ''}</span>
              </div>
            </div>
          </div>
          <button className="w-8 h-8 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
            <ArrowUpRight size={16} />
          </button>
        </div>

        {/* Workflow Summary */}
        <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center justify-between group cursor-pointer hover:border-blue-300 transition-colors" onClick={() => router.push('/workflow')}>
          <div className="flex items-center gap-4">
            <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-100 text-blue-600">
              <Network size={20} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">İş Akışı & Bağımlılık</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-zinc-900">{summary?.bottlenecks?.count ?? '—'}</span>
                <span className="text-[11px] font-medium text-red-500">Kritik Darboğaz</span>
              </div>
            </div>
          </div>
          <button className="w-8 h-8 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
            <ArrowUpRight size={16} />
          </button>
        </div>

        {/* Risk Summary */}
        <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center justify-between group cursor-pointer hover:border-amber-300 transition-colors" onClick={() => router.push('/risks')}>
          <div className="flex items-center gap-4">
            <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-100 text-amber-600">
              <ShieldAlert size={20} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">Risk Simülasyonu</p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-zinc-900">{summary?.risk?.confidence ? `%${summary.risk.confidence.replace('%', '')}` : '—'}</span>
                <span className="text-[11px] font-medium text-zinc-500">Güven Skoru</span>
              </div>
            </div>
          </div>
          <button className="w-8 h-8 rounded-full bg-zinc-50 flex items-center justify-center text-zinc-400 group-hover:bg-amber-50 group-hover:text-amber-600 transition-colors">
            <ArrowUpRight size={16} />
          </button>
        </div>
      </div>

      {/* Kanban Board Header */}
      <div className="flex justify-between items-end mb-4 shrink-0 px-1">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900 mb-1">Ana Görev Panosu</h2>
          <p className="text-zinc-500 text-[13px]">Yapay zeka destekli akıllı görev yönetimi ve önceliklendirme</p>
        </div>
        <div className="flex gap-2 items-center">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" size={14} />
            <input
              type="text"
              placeholder="Görev ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-zinc-100/80 border border-transparent rounded-lg text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-zinc-300 focus:ring-2 focus:ring-zinc-100 transition-all w-44"
            />
          </div>
          <div className="relative">
            <div
              onClick={() => setIsTeamDropdownOpen(!isTeamDropdownOpen)}
              className="flex -space-x-2 mr-4 cursor-pointer hover:opacity-80 transition-opacity"
            >
              <img src="https://i.pravatar.cc/150?u=dev1" className="w-8 h-8 rounded-full border-2 border-[#FBFBFD]" alt="User" />
              <img src="https://i.pravatar.cc/150?u=dev2" className="w-8 h-8 rounded-full border-2 border-[#FBFBFD]" alt="User" />
              <img src="https://i.pravatar.cc/150?u=dev3" className="w-8 h-8 rounded-full border-2 border-[#FBFBFD]" alt="User" />
              <div className="w-8 h-8 rounded-full border-2 border-[#FBFBFD] bg-zinc-100 flex items-center justify-center text-[10px] font-bold text-zinc-600">+2</div>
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
          <button onClick={() => openNewTask()} className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-lg text-[13px] font-medium hover:bg-zinc-800 transition-all shadow-sm ring-1 ring-zinc-900/5">
            <Plus size={14} /> Yeni Görev
          </button>
        </div>
      </div>

      {/* Search indicator */}
      {searchQuery.trim() && (
        <div className="flex items-center gap-2 mb-3 px-1">
          <span className="text-[12px] text-zinc-500">
            <span className="font-semibold text-zinc-700">{tasks.length}</span> sonuç bulundu: "{searchQuery}"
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
              <div key={col.id} className="w-[320px] shrink-0 flex flex-col bg-zinc-100/50 rounded-2xl border border-zinc-200/50 p-3">
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[13px] font-semibold text-zinc-900">{col.title}</h3>
                    <span className="text-[11px] font-medium text-zinc-500 bg-white px-2 py-0.5 rounded-full border border-zinc-200/80 shadow-sm">
                      {colTasks.length}
                    </span>
                  </div>
                  <div className="relative">
                    <button
                      onClick={(e) => { e.stopPropagation(); setOpenColMenu(openColMenu === col.id ? null : col.id); }}
                      className="text-zinc-400 hover:text-zinc-900 transition-colors p-1 hover:bg-zinc-200/50 rounded-md"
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
                  {colTasks.map(task => (
                    <div key={task.id} onClick={() => setSelectedTask(task)} className="bg-white border border-zinc-200/80 rounded-xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] hover:border-zinc-300 transition-all cursor-pointer group">
                      <div className="flex justify-between items-start mb-2.5">
                        <div className="flex gap-1.5 flex-wrap">
                          {task.tags.map(tag => (
                            <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded border border-zinc-200/50">
                              {tag}
                            </span>
                          ))}
                          {task.priority === 'high' && (
                            <span className="text-[10px] font-semibold uppercase tracking-wider bg-red-50 text-red-600 px-1.5 py-0.5 rounded border border-red-100 flex items-center gap-1">
                              <AlertTriangle size={10} /> Yüksek
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <button
                            onClick={(e) => { e.stopPropagation(); setOpenTaskMenu(openTaskMenu === task.id ? null : task.id); }}
                            className="text-zinc-300 hover:text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity"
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

                      <h4 className="font-semibold text-[13px] text-zinc-900 mb-3 leading-snug group-hover:text-blue-600 transition-colors">{task.title}</h4>

                      {task.progress !== null && task.progress !== undefined && (
                        <div className="mb-3">
                          <div className="flex justify-between text-[11px] font-medium text-zinc-500 mb-1.5">
                            <span className="flex items-center gap-1"><Clock size={12} /> İlerleme</span>
                            <span className="text-zinc-900">{task.progress}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                            <div className="h-full bg-zinc-900 rounded-full" style={{ width: `${task.progress}%` }}></div>
                          </div>
                        </div>
                      )}

                      {task.ai_suggestion && (
                        <div className="mb-3 p-2 bg-blue-50/50 border border-blue-100/50 rounded-lg flex items-start gap-2">
                          <BrainCircuit size={14} className="text-blue-500 mt-0.5 shrink-0" />
                          <p className="text-[11px] text-blue-800 leading-relaxed">{task.ai_suggestion}</p>
                        </div>
                      )}

                      {task.ai_warning && (
                        <div className="mb-3 p-2 bg-red-50/50 border border-red-100/50 rounded-lg flex items-start gap-2">
                          <AlertTriangle size={14} className="text-red-500 mt-0.5 shrink-0" />
                          <p className="text-[11px] text-red-800 leading-relaxed">{task.ai_warning}</p>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-100">
                        <div className="flex items-center gap-2">
                          <img src={task.assignee_avatar} alt="Assignee" className="w-6 h-6 rounded-full border border-zinc-200" />
                          <span className="text-[11px] font-semibold text-zinc-600 bg-zinc-50 border border-zinc-200/80 px-1.5 py-0.5 rounded flex items-center gap-1 shadow-sm">
                            <Zap size={10} className="fill-amber-400 text-amber-400" /> {task.points}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-zinc-400">
                          {task.comments_count > 0 && (
                            <div className="flex items-center gap-1 text-[11px] font-medium hover:text-zinc-600 transition-colors">
                              <MessageSquare size={14} strokeWidth={1.5} /> <span>{task.comments_count}</span>
                            </div>
                          )}
                          {task.attachments_count > 0 && (
                            <div className="flex items-center gap-1 text-[11px] font-medium hover:text-zinc-600 transition-colors">
                              <Paperclip size={14} strokeWidth={1.5} /> <span>{task.attachments_count}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {col.id === 'done' && tasks.filter(t => t.column_id === 'done').length > 3 && (
                    <div className="bg-transparent border border-zinc-200/80 border-dashed rounded-xl p-2.5 flex items-center justify-center text-zinc-400 gap-2 hover:bg-zinc-50 hover:text-zinc-600 transition-colors cursor-pointer">
                      <CheckCircle2 size={14} />
                      <span className="text-[12px] font-medium">{tasks.filter(t => t.column_id === 'done').length - 3} görev daha gizlendi</span>
                    </div>
                  )}
                </div>

                <button onClick={() => openNewTask(col.id)} className="mt-2 flex items-center justify-center gap-2 p-2 text-[12px] font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/50 rounded-xl transition-all border border-transparent">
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
    </div>
  );
}
