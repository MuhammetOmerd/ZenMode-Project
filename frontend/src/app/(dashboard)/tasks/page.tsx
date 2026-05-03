'use client'

import { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
    MoreHorizontal, MessageSquare, Paperclip, BrainCircuit, CheckCircle2,
    Zap, Plus, AlertTriangle, Activity, ShieldAlert, Network, Clock,
    Loader2, GripVertical, Columns, X, Pencil, Trash2, Check,
    Search, LayoutList, LayoutGrid, Square, ListChecks, ArrowUpDown,
    ChevronDown, ChevronUp, User,
} from 'lucide-react';
import { useMultiApi } from '@/hooks/useTasksApi';
import { tasksApi, dashboardApi } from '@/lib/tasks-api';
import type { Task, Column } from '@/lib/api';
import type { Task as ModalTask } from '@/lib/tasks-api';
import NewTaskModal from '@/components/tasks/NewTaskModal';
import { AiTaskDialog } from '@/features/ai-task-creator/components/AiTaskDialog';
import { KanbanColumnSkeleton } from '@/components/ui/skeleton';
import TaskDetailModal from '@/components/tasks/TaskDetailModal';
import { useToast } from '@/components/shared/Toast';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useWebSocket, usePagePresence } from '@/hooks/useWebSocket';

// ── Subtask type (localStorage) ──────────────────────────────────
interface Subtask { id: string; text: string; done: boolean }
const SUBTASK_KEY = (taskId: string) => `zenteam-subtasks-${taskId}`;
const loadSubtasks = (taskId: string): Subtask[] => {
    try { return JSON.parse(localStorage.getItem(SUBTASK_KEY(taskId)) || '[]'); } catch { return []; }
};
const persistSubtasks = (taskId: string, items: Subtask[]) =>
    localStorage.setItem(SUBTASK_KEY(taskId), JSON.stringify(items));

export default function TasksPage() {
    const { showToast } = useToast();
    const router = useRouter();
    const { activeWorkspace } = useWorkspaceStore();
    const wsPrefix = activeWorkspace ? `/w/${activeWorkspace.id}` : '';
    const teamId = activeWorkspace?.id || '';
    const { data, setData, loading, error, refetch } = useMultiApi({
        columns: () => tasksApi.getColumns(teamId),
        tasks: () => tasksApi.getAll(teamId),
        summary: () => dashboardApi.getSummary(teamId),
    });

    const columns: Column[] = data.columns || [];
    const rawTasks = (data.tasks || []) as Array<Omit<Task, 'column_id'> & { column_id: string | null }>;
    const tasks: Task[] = rawTasks.map((task) => ({
        ...task,
        column_id: task.column_id ?? columns[0]?.id ?? 'backlog',
    }));
    const summary = data.summary;

    // ── Real-time ──────────────────────────────────────────────────
    usePagePresence('/tasks');
    useWebSocket('task.created', (p) => setData(prev => ({ ...prev, tasks: [p as Task, ...(prev.tasks || [])] })));
    useWebSocket('task.updated', (p) => { const u = p as Task; setData(prev => ({ ...prev, tasks: (prev.tasks || []).map(t => t.id === u.id ? u : t) })); });
    useWebSocket('task.moved', (p) => { const { task_id, column_id } = p as any; setData(prev => ({ ...prev, tasks: (prev.tasks || []).map(t => t.id === task_id ? { ...t, column_id } : t) })); });
    useWebSocket('task.deleted', (p) => { const { task_id } = p as any; setData(prev => ({ ...prev, tasks: (prev.tasks || []).filter(t => t.id !== task_id) })); });
    useWebSocket('column.created', (p) => setData(prev => ({ ...prev, columns: [...(prev.columns || []), p as Column] })));
    useWebSocket('column.updated', (p) => { const u = p as Column; setData(prev => ({ ...prev, columns: (prev.columns || []).map(c => c.id === u.id ? u : c) })); });
    useWebSocket('column.deleted', (p) => { const { col_id } = p as any; setData(prev => ({ ...prev, columns: (prev.columns || []).filter(c => c.id !== col_id) })); });

    // ── UI State ────────────────────────────────────────────────────
    const [isNewTaskOpen, setIsNewTaskOpen]           = useState(false);
    const [defaultColumnId, setDefaultColumnId]       = useState<string | undefined>(undefined);
    const [filterPriority, setFilterPriority]         = useState<string | null>(null);
    const [selectedTask, setSelectedTask]             = useState<Task | null>(null);
    const [searchQuery, setSearchQuery]               = useState('');
    const [viewMode, setViewMode]                     = useState<'kanban' | 'table'>('kanban');
    const [isAiTaskModalOpen, setIsAiTaskModalOpen]   = useState(false);
    
    const isFrozen = activeWorkspace?.status === 'frozen';

    // ── Table sort ──────────────────────────────────────────────────
    const [tableSortKey, setTableSortKey] = useState<string>('priority');
    const [tableSortDir, setTableSortDir] = useState<'asc' | 'desc'>('asc');

    // ── Inline Quick Add ────────────────────────────────────────────
    const [inlineAddColId, setInlineAddColId]   = useState<string | null>(null);
    const [inlineAddTitle, setInlineAddTitle]   = useState('');
    const [inlineAddLoading, setInlineAddLoading] = useState(false);
    const inlineInputRef = useRef<HTMLInputElement>(null);

    // ── Subtasks ────────────────────────────────────────────────────
    const [expandedSubtasks, setExpandedSubtasks] = useState<Set<string>>(new Set());
    const [subtasksMap, setSubtasksMap]           = useState<Record<string, Subtask[]>>({});
    const [newSubtaskText, setNewSubtaskText]     = useState<Record<string, string>>({});

    // ── Column add ──────────────────────────────────────────────────
    const [isAddingColumn, setIsAddingColumn]     = useState(false);
    const [newColumnTitle, setNewColumnTitle]     = useState('');
    const [addingColumnLoading, setAddingColumnLoading] = useState(false);
    const newColumnInputRef = useRef<HTMLInputElement>(null);

    // ── Column actions ──────────────────────────────────────────────
    const [editingColId, setEditingColId]         = useState<string | null>(null);
    const [editingColTitle, setEditingColTitle]   = useState('');
    const [colActionLoading, setColActionLoading] = useState(false);
    const [confirmDeleteColId, setConfirmDeleteColId] = useState<string | null>(null);

    // ── Task menu ───────────────────────────────────────────────────
    const [openMenuTaskId, setOpenMenuTaskId]       = useState<string | null>(null);
    const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
    const [taskActionLoading, setTaskActionLoading] = useState(false);
    const menuLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // ── Drag & Drop ─────────────────────────────────────────────────
    const [pendingMoves, setPendingMoves]           = useState<Record<string, string>>({});
    const [draggingTaskId, setDraggingTaskId]       = useState<string | null>(null);
    const [dragOverColId, setDragOverColId]         = useState<string | null>(null);
    const [dragPos, setDragPos]                     = useState({ x: 0, y: 0 });
    const dragStateRef = useRef<{ taskId: string; startX: number; startY: number; offX: number; offY: number; live: boolean } | null>(null);
    const columnRefs = useRef<Record<string, HTMLDivElement | null>>({});

    useEffect(() => { if (isAddingColumn) newColumnInputRef.current?.focus(); }, [isAddingColumn]);
    useEffect(() => { if (inlineAddColId) setTimeout(() => inlineInputRef.current?.focus(), 50); }, [inlineAddColId]);

    // ── Close task menu on outside click ────────────────────────────
    useEffect(() => {
        if (!openMenuTaskId) return;
        const close = () => { setOpenMenuTaskId(null); setConfirmDeleteTaskId(null); };
        document.addEventListener('click', close);
        return () => document.removeEventListener('click', close);
    }, [openMenuTaskId]);

    // ── Constants ───────────────────────────────────────────────────
    const PRIORITY_OPTIONS = [
        { id: 'urgent', label: 'Acil',   color: 'text-red-600',    bg: 'bg-red-50',    border: 'border-red-300',    dot: 'bg-red-500'    },
        { id: 'high',   label: 'Yüksek', color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-300', dot: 'bg-orange-400' },
        { id: 'medium', label: 'Orta',   color: 'text-amber-600',  bg: 'bg-amber-50',  border: 'border-amber-300',  dot: 'bg-amber-400'  },
        { id: 'low',    label: 'Düşük',  color: 'text-slate-500',  bg: 'bg-slate-50',  border: 'border-slate-300',  dot: 'bg-slate-400'  },
    ];
    const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

    const priorityBorderClass = (priority: string) => {
        switch (priority) {
            case 'urgent': return 'border-l-red-500';
            case 'high':   return 'border-l-orange-400';
            case 'medium': return 'border-l-amber-400';
            default:       return 'border-l-transparent';
        }
    };

    // ── Derived data ────────────────────────────────────────────────
    const displayedTasks = tasks
        .map(t => t.id in pendingMoves ? { ...t, column_id: pendingMoves[t.id] } : t)
        .filter(t => !filterPriority || t.priority === filterPriority);

    const filteredTasks = searchQuery
        ? displayedTasks.filter(t => {
            const q = searchQuery.toLowerCase();
            return t.title.toLowerCase().includes(q)
                || (t.description?.toLowerCase() || '').includes(q)
                || t.tags.some(tag => tag.toLowerCase().includes(q));
          })
        : displayedTasks;

    const selectedTaskForModal: ModalTask | null = selectedTask
        ? {
            ...selectedTask,
            column_id: selectedTask.column_id ?? columns[0]?.id ?? 'backlog',
        }
        : null;

    const tableTasks = [...filteredTasks].sort((a, b) => {
        let av: string | number | undefined, bv: string | number | undefined;
        if (tableSortKey === 'priority') { av = PRIORITY_ORDER[a.priority] ?? 4; bv = PRIORITY_ORDER[b.priority] ?? 4; }
        else if (tableSortKey === 'title') { av = a.title.toLowerCase(); bv = b.title.toLowerCase(); }
        else if (tableSortKey === 'points') { av = a.points; bv = b.points; }
        else if (tableSortKey === 'column') {
            av = columns.find(c => c.id === a.column_id)?.title ?? '';
            bv = columns.find(c => c.id === b.column_id)?.title ?? '';
        } else return 0;
        if (av < bv) return tableSortDir === 'asc' ? -1 : 1;
        if (av > bv) return tableSortDir === 'asc' ? 1 : -1;
        return 0;
    });

    const toggleTableSort = (key: string) => {
        if (tableSortKey === key) setTableSortDir(d => d === 'asc' ? 'desc' : 'asc');
        else { setTableSortKey(key); setTableSortDir('asc'); }
    };

    // ── Handlers ────────────────────────────────────────────────────
    const openNewTask = (columnId?: string) => { if (isFrozen) return; setDefaultColumnId(columnId); setIsNewTaskOpen(true); };

    const handleAddColumn = async () => {
        if (isFrozen) return;
        const title = newColumnTitle.trim();
        if (!title) return;
        setAddingColumnLoading(true);
        try {
            await tasksApi.createColumn(teamId, title);
            setNewColumnTitle(''); setIsAddingColumn(false);
            refetch(); showToast(`"${title}" sütunu oluşturuldu`, 'success');
        } catch { showToast('Sütun oluşturulurken hata oluştu', 'error'); }
        finally { setAddingColumnLoading(false); }
    };

    const handleDeleteTask = async (taskId: string) => {
        if (isFrozen) return;
        if (confirmDeleteTaskId !== taskId) { setConfirmDeleteTaskId(taskId); return; }
        setTaskActionLoading(true);
        try {
            await tasksApi.delete(taskId, teamId);
            setData(prev => ({ ...prev, tasks: (prev.tasks as Task[] || []).filter(t => t.id !== taskId) }));
            setOpenMenuTaskId(null); setConfirmDeleteTaskId(null);
            showToast('Görev silindi', 'success');
        } catch { showToast('Silme başarısız', 'error'); }
        finally { setTaskActionLoading(false); }
    };

    const startEditCol = (col: Column) => { if (isFrozen) return; setEditingColId(col.id); setEditingColTitle(col.title); };
    const saveEditCol = async (colId: string) => {
        if (isFrozen) return;
        const title = editingColTitle.trim(); if (!title) return;
        setColActionLoading(true);
        try {
            await tasksApi.updateColumn(colId, teamId, { title });
            setData(prev => ({ ...prev, columns: (prev.columns as Column[] || []).map(c => c.id === colId ? { ...c, title } : c) }));
            setEditingColId(null); showToast('Sütun adı güncellendi', 'success');
        } catch { showToast('Güncelleme başarısız', 'error'); }
        finally { setColActionLoading(false); }
    };
    const handleDeleteCol = async (colId: string) => {
        if (isFrozen) return;
        if (confirmDeleteColId !== colId) { setConfirmDeleteColId(colId); return; }
        setColActionLoading(true);
        try {
            await tasksApi.deleteColumn(colId, teamId);
            setConfirmDeleteColId(null); refetch(); showToast('Sütun silindi', 'success');
        } catch { showToast('Silme başarısız', 'error'); }
        finally { setColActionLoading(false); }
    };

    // ── Inline Quick Add ────────────────────────────────────────────
    const handleInlineAdd = async (colId: string) => {
        if (isFrozen) return;
        const title = inlineAddTitle.trim();
        if (!title) { setInlineAddColId(null); return; }
        setInlineAddLoading(true);
        try {
            const task = await tasksApi.create({ title, column_id: colId, priority: 'medium', points: 1, tags: [] }, teamId);
            setData(prev => ({ ...prev, tasks: [...(prev.tasks || []), task] }));
            setInlineAddTitle(''); setInlineAddColId(null);
            showToast(`"${title}" oluşturuldu`, 'success');
        } catch { showToast('Görev oluşturma başarısız', 'error'); }
        finally { setInlineAddLoading(false); }
    };

    // ── Subtask helpers ─────────────────────────────────────────────
    const getSubtasks = (taskId: string): Subtask[] => subtasksMap[taskId] ?? loadSubtasks(taskId);

    const toggleSubtasksPanel = (taskId: string) => {
        setExpandedSubtasks(prev => {
            const next = new Set(prev);
            if (next.has(taskId)) { next.delete(taskId); }
            else {
                next.add(taskId);
                if (!subtasksMap[taskId]) setSubtasksMap(p => ({ ...p, [taskId]: loadSubtasks(taskId) }));
            }
            return next;
        });
    };

    const toggleSubtaskDone = (taskId: string, subId: string) => {
        if (isFrozen) return;
        const items = getSubtasks(taskId).map(s => s.id === subId ? { ...s, done: !s.done } : s);
        persistSubtasks(taskId, items);
        setSubtasksMap(p => ({ ...p, [taskId]: items }));
    };

    const addSubtask = (taskId: string) => {
        if (isFrozen) return;
        const text = (newSubtaskText[taskId] || '').trim();
        if (!text) return;
        const items = [...getSubtasks(taskId), { id: crypto.randomUUID(), text, done: false }];
        persistSubtasks(taskId, items);
        setSubtasksMap(p => ({ ...p, [taskId]: items }));
        setNewSubtaskText(p => ({ ...p, [taskId]: '' }));
    };

    const deleteSubtask = (taskId: string, subId: string) => {
        if (isFrozen) return;
        const items = getSubtasks(taskId).filter(s => s.id !== subId);
        persistSubtasks(taskId, items);
        setSubtasksMap(p => ({ ...p, [taskId]: items }));
    };

    // ── Drag & Drop ─────────────────────────────────────────────────
    const getColIdAtPoint = (x: number, y: number): string | null => {
        for (const [colId, el] of Object.entries(columnRefs.current)) {
            if (!el) continue;
            const r = el.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return colId;
        }
        return null;
    };

    const handleDrop = async (taskId: string, colId: string) => {
        if (isFrozen) return;
        const task = displayedTasks.find(t => t.id === taskId);
        if (!task || task.column_id === colId) return;
        setPendingMoves(prev => ({ ...prev, [taskId]: colId }));
        try {
            await tasksApi.move(taskId, colId, teamId);
            setData(prev => ({ ...prev, tasks: (prev.tasks as Task[] || []).map(t => t.id === taskId ? { ...t, column_id: colId } : t) }));
            setPendingMoves(prev => { const m = { ...prev }; delete m[taskId]; return m; });
            const colName = columns.find(c => c.id === colId)?.title ?? colId;
            showToast(`Görev "${task.title}" → ${colName} taşındı`, 'success');
        } catch {
            setPendingMoves(prev => { const m = { ...prev }; delete m[taskId]; return m; });
            showToast('Görev taşıma başarısız', 'error');
        }
    };

    const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>, task: Task) => {
        if (isFrozen || e.button !== 0) return;
        e.preventDefault();
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        dragStateRef.current = { taskId: task.id, startX: e.clientX, startY: e.clientY, offX: e.clientX - rect.left, offY: e.clientY - rect.top, live: false };

        const onMove = (ev: PointerEvent) => {
            const st = dragStateRef.current; if (!st) return;
            if (!st.live) {
                if (Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < 6) return;
                st.live = true; setDraggingTaskId(st.taskId);
            }
            setDragPos({ x: ev.clientX - st.offX, y: ev.clientY - st.offY });
            setDragOverColId(getColIdAtPoint(ev.clientX, ev.clientY));
        };
        const onUp = (ev: PointerEvent) => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
            const st = dragStateRef.current; dragStateRef.current = null; if (!st) return;
            if (st.live) {
                const colId = getColIdAtPoint(ev.clientX, ev.clientY);
                if (colId) handleDrop(st.taskId, colId);
            } else {
                const t = displayedTasks.find(t => t.id === st.taskId);
                if (t) setSelectedTask(t);
            }
            setDraggingTaskId(null); setDragOverColId(null); setDragPos({ x: 0, y: 0 });
        };
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
    };

    // ── Loading / Error ─────────────────────────────────────────────
    if (loading) return (
        <div className="flex gap-4 overflow-x-auto pb-4">
            {Array.from({ length: 4 }).map((_, i) => <KanbanColumnSkeleton key={i} />)}
        </div>
    );
    if (error) return (
        <div className="h-full flex items-center justify-center">
            <div className="text-center">
                <AlertTriangle size={32} className="text-red-600 mx-auto mb-2" />
                <p className="text-slate-500 text-sm">Veriler yüklenirken hata oluştu</p>
                <p className="text-slate-500 text-xs mt-1">{error}</p>
                <button onClick={() => refetch()} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm hover:bg-violet-500 transition-colors">Tekrar Dene</button>
            </div>
        </div>
    );

    return (
        <div className="h-full flex flex-col">
            {isFrozen && (
                <div className="mb-4 bg-amber-500/10 border border-amber-500/30 text-amber-700 px-4 py-3 rounded-xl flex items-center justify-between shadow-sm animate-fadeIn">
                    <div className="flex items-center gap-3">
                        <AlertTriangle size={20} className="text-amber-500" />
                        <div>
                            <h3 className="text-sm font-semibold">Salt-Okunur Mod (Dondurulmuş Takım)</h3>
                            <p className="text-xs mt-0.5 opacity-80">Bu takım geçici olarak dondurulmuştur. Görev ekleme, taşıma veya düzenleme işlemleri devre dışıdır.</p>
                        </div>
                    </div>
                </div>
            )}
            
            {/* ── Top Summary Cards ──────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 shrink-0">
                <div onClick={() => router.push(`${wsPrefix}/health-matrix`)} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-4 cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/30 transition-colors">
                    <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 text-emerald-600"><Activity size={20} strokeWidth={2} /></div>
                    <div><p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">Sağlık Matrisi</p><div className="flex items-baseline gap-1.5"><span className="text-xl font-bold text-slate-900">{summary?.health?.score ?? '—'}</span><span className="text-[11px] font-medium text-emerald-600">{summary?.health?.trend ? `+${summary.health.trend}` : ''}</span></div></div>
                </div>
                <div onClick={() => router.push(`${wsPrefix}/workflow`)} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-4 cursor-pointer hover:border-blue-300 hover:bg-blue-50/30 transition-colors">
                    <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-200 text-blue-600"><Network size={20} strokeWidth={2} /></div>
                    <div><p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">İş Akışı & Bağımlılık</p><div className="flex items-baseline gap-1.5"><span className="text-xl font-bold text-slate-900">{summary?.bottlenecks?.count ?? '—'}</span><span className="text-[11px] font-medium text-red-600">Kritik Darboğaz</span></div></div>
                </div>
                <div onClick={() => router.push(`${wsPrefix}/risks`)} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-4 cursor-pointer hover:border-amber-300 hover:bg-amber-50/30 transition-colors">
                    <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-amber-600"><ShieldAlert size={20} strokeWidth={2} /></div>
                    <div><p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">Risk Simülasyonu</p><div className="flex items-baseline gap-1.5"><span className="text-xl font-bold text-slate-900">{summary?.risk?.confidence ? `%${summary.risk.confidence.replace('%', '')}` : '—'}</span><span className="text-[11px] font-medium text-slate-500">Güven Skoru</span></div></div>
                </div>
            </div>

            {/* ── Board Header ───────────────────────────────────── */}
            <div className="flex justify-between items-center mb-3 shrink-0 px-1 gap-3 flex-wrap">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight text-slate-900 mb-0.5">Ana Görev Panosu</h2>
                    <p className="text-slate-500 text-[13px]">Yapay zeka destekli akıllı görev yönetimi</p>
                </div>
                <div className="flex gap-2 items-center flex-wrap">
                    {/* Search */}
                    <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Görev ara..."
                            className="pl-7 pr-7 py-1.5 text-[13px] bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400/30 focus:border-blue-400 w-44 placeholder:text-slate-400 text-slate-800"
                        />
                        {searchQuery && (
                            <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-opacity duration-150">
                                <X size={12} />
                            </button>
                        )}
                    </div>
                    {/* View Toggle */}
                    <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                        <button
                            onClick={() => setViewMode('kanban')}
                            title="Kanban görünümü"
                            className={`p-1.5 rounded-md transition-all ${viewMode === 'kanban' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <LayoutGrid size={15} />
                        </button>
                        <button
                            onClick={() => setViewMode('table')}
                            title="Tablo görünümü"
                            className={`p-1.5 rounded-md transition-all ${viewMode === 'table' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <LayoutList size={15} />
                        </button>
                    </div>
                    <button disabled={isFrozen} onClick={() => setIsAddingColumn(true)} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all border border-slate-200 ${isFrozen ? 'opacity-50 cursor-not-allowed bg-slate-100 text-slate-400' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                        <Columns size={14} /> Sütun Ekle
                    </button>
                    <button disabled={isFrozen} onClick={() => setIsAiTaskModalOpen(true)} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all shadow-sm ${isFrozen ? 'opacity-50 cursor-not-allowed bg-slate-300 text-slate-500' : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/30'}`}>
                        <BrainCircuit size={14} /> AI ile Oluştur
                    </button>
                    <button disabled={isFrozen} onClick={() => openNewTask()} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all shadow-sm ${isFrozen ? 'opacity-50 cursor-not-allowed bg-slate-400 text-white' : 'bg-slate-800 text-white hover:bg-slate-700'}`}>
                        <Plus size={14} /> Yeni Görev
                    </button>
                </div>
            </div>

            {/* ── Filter Bar ─────────────────────────────────────── */}
            <div className="flex items-center gap-2 mb-4 shrink-0 px-1 flex-wrap">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Öncelik:</span>
                <button onClick={() => setFilterPriority(null)} className={`px-3 py-1 rounded-full text-[12px] font-semibold border transition-all ${!filterPriority ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'}`}>
                    Tümü
                </button>
                {PRIORITY_OPTIONS.map(p => (
                    <button key={p.id} onClick={() => setFilterPriority(filterPriority === p.id ? null : p.id)}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold border transition-all ${filterPriority === p.id ? `${p.bg} ${p.color} ${p.border}` : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />{p.label}
                    </button>
                ))}
                {(filterPriority || searchQuery) && (
                    <span className="text-[11px] text-slate-400 ml-1 flex items-center gap-2">
                        {filteredTasks.length} görev {searchQuery && `"${searchQuery}" için`}
                    </span>
                )}
            </div>

            {/* ── Table View ─────────────────────────────────────── */}
            {viewMode === 'table' && (
                <div className="flex-1 overflow-auto animate-fadeIn">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 sticky top-0 z-10">
                                {[
                                    { key: 'priority', label: 'Öncelik' },
                                    { key: 'title',    label: 'Görev' },
                                    { key: 'column',   label: 'Sütun' },
                                    { key: 'points',   label: 'Puan' },
                                ].map(col => (
                                    <th key={col.key} className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        <button onClick={() => toggleTableSort(col.key)} className="flex items-center gap-1 hover:text-slate-800 transition-colors">
                                            {col.label}
                                            {tableSortKey === col.key
                                                ? (tableSortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)
                                                : <ArrowUpDown size={11} className="opacity-40" />
                                            }
                                        </button>
                                    </th>
                                ))}
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Etiketler</th>
                                <th className="px-4 py-2.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tableTasks.map(task => {
                                const p = PRIORITY_OPTIONS.find(o => o.id === task.priority);
                                const colTitle = columns.find(c => c.id === task.column_id)?.title ?? task.column_id;
                                return (
                                    <tr key={task.id} className="border-b border-slate-100 hover:bg-slate-50/70 transition-colors group">
                                        <td className="px-4 py-2.5">
                                            {p && (
                                                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${p.bg} ${p.color} ${p.border}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />{p.label}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5 max-w-[260px]">
                                            <button onClick={() => setSelectedTask(task)} className="text-[13px] font-semibold text-slate-900 hover:text-blue-600 transition-colors text-left truncate w-full">
                                                {task.title}
                                            </button>
                                            {task.description && <p className="text-[11px] text-slate-400 truncate mt-0.5">{task.description}</p>}
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <span className="text-[12px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">{colTitle}</span>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <span className="text-[12px] font-bold text-slate-700 flex items-center gap-1">
                                                <Zap size={11} className="fill-amber-500 text-amber-600" />{task.points}
                                            </span>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <div className="flex gap-1 flex-wrap">
                                                {task.tags.slice(0, 3).map(tag => (
                                                    <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">{tag}</span>
                                                ))}
                                                {task.tags.length > 3 && <span className="text-[10px] text-slate-400">+{task.tags.length - 3}</span>}
                                            </div>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => setSelectedTask(task)} className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors" title="Düzenle">
                                                    <Pencil size={13} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteTask(task.id)}
                                                    className={`p-1.5 rounded-lg transition-colors ${confirmDeleteTaskId === task.id ? 'text-white bg-red-500' : 'text-slate-400 hover:text-red-500 hover:bg-red-50'}`}
                                                    title={confirmDeleteTaskId === task.id ? 'Onayla' : 'Sil'}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {tableTasks.length === 0 && (
                                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400 text-[13px]">Görev bulunamadı</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* ── Kanban View ────────────────────────────────────── */}
            {viewMode === 'kanban' && (
                <div className="overflow-x-auto pb-4 flex-1 animate-fadeIn">
                    <div className="flex gap-4 min-w-max px-1 items-start">
                        {columns.map(col => {
                            const colTasks = filteredTasks.filter(t => t.column_id === col.id);
                            const urgentCount = colTasks.filter(t => t.priority === 'urgent').length;
                            const highCount   = colTasks.filter(t => t.priority === 'high').length;
                            const isOver = dragOverColId === col.id;

                            return (
                                <div key={col.id} ref={(el) => { columnRefs.current[col.id] = el; }}
                                    className={`w-[285px] shrink-0 flex flex-col rounded-2xl border p-3 transition-all duration-150 max-h-[calc(100vh-360px)] min-h-[200px] ${isOver ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-300 ring-offset-1 scale-[1.01]' : 'bg-slate-50 border-slate-200'}`}>

                                    {/* Column header */}
                                    <div className="group/col flex items-center justify-between mb-3 px-1">
                                        <div className="flex items-center gap-2 flex-1 min-w-0">
                                            {editingColId === col.id ? (
                                                <input autoFocus value={editingColTitle} onChange={e => setEditingColTitle(e.target.value)}
                                                    onKeyDown={e => { if (e.key === 'Enter') saveEditCol(col.id); if (e.key === 'Escape') setEditingColId(null); }}
                                                    onBlur={() => saveEditCol(col.id)}
                                                    className="flex-1 text-[13px] font-semibold text-slate-900 bg-white border border-blue-400 rounded-lg px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-400/30 min-w-0" />
                                            ) : (
                                                <>
                                                    <h3 className="text-[13px] font-semibold text-slate-900 truncate">{col.title}</h3>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">{colTasks.length}</span>
                                                        {urgentCount > 0 && <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />{urgentCount}</span>}
                                                        {highCount > 0 && <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded-full flex items-center gap-0.5"><span className="w-1.5 h-1.5 rounded-full bg-orange-400 inline-block" />{highCount}</span>}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button onClick={(e) => { e.stopPropagation(); startEditCol(col); }} title="Yeniden Adlandır" className="opacity-0 group-hover/col:opacity-100 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-all"><Pencil size={13} /></button>
                                            {confirmDeleteColId === col.id ? (
                                                <button onClick={(e) => { e.stopPropagation(); handleDeleteCol(col.id); }} disabled={colActionLoading} className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500 text-white text-[11px] font-bold hover:bg-red-600 transition-colors">
                                                    {colActionLoading ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} Sil
                                                </button>
                                            ) : (
                                                <button onClick={(e) => { e.stopPropagation(); setConfirmDeleteColId(col.id); setTimeout(() => setConfirmDeleteColId(null), 3000); }} title="Sütunu Sil" className="opacity-0 group-hover/col:opacity-100 p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"><Trash2 size={13} /></button>
                                            )}
                                        </div>
                                    </div>

                                    {isOver && colTasks.length === 0 && (
                                        <div className="flex-1 flex items-center justify-center border-2 border-dashed border-blue-300 rounded-xl mb-2 min-h-[80px]">
                                            <p className="text-[12px] font-medium text-blue-400">Buraya bırak</p>
                                        </div>
                                    )}

                                    {/* Task cards */}
                                    <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                                        {colTasks.map(task => {
                                            const isDragging = draggingTaskId === task.id;
                                            const taskSubs = getSubtasks(task.id);
                                            const doneSubs = taskSubs.filter(s => s.done).length;
                                            const isSubExpanded = expandedSubtasks.has(task.id);
                                            const isSearchMatch = !searchQuery || task.title.toLowerCase().includes(searchQuery.toLowerCase()) || (task.description?.toLowerCase() || '').includes(searchQuery.toLowerCase());

                                            return (
                                                <div key={task.id}
                                                    onPointerDown={(e) => handleCardPointerDown(e, task)}
                                                    className={`bg-white border border-slate-200 border-l-4 ${priorityBorderClass(task.priority)} rounded-xl p-3.5 transition-all group select-none
                                                        ${isDragging ? 'opacity-40 scale-95 cursor-grabbing shadow-lg ring-2 ring-blue-300' : 'cursor-grab hover:shadow-md hover:-translate-y-0.5'}
                                                        ${!isSearchMatch ? 'opacity-40' : ''}`}>

                                                    {/* Tags + priority + menu row */}
                                                    <div className="flex justify-between items-start mb-2.5">
                                                        <div className="flex gap-1.5 flex-wrap">
                                                            {task.tags.map(tag => (
                                                                <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">{tag}</span>
                                                            ))}
                                                            {task.priority && task.priority !== 'low' && (() => {
                                                                const p = PRIORITY_OPTIONS.find(o => o.id === task.priority);
                                                                if (!p) return null;
                                                                return (
                                                                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${p.bg} ${p.color} px-1.5 py-0.5 rounded border ${p.border} flex items-center gap-1`}>
                                                                        {task.priority === 'urgent' && <AlertTriangle size={9} />}{p.label}
                                                                    </span>
                                                                );
                                                            })()}
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <GripVertical size={14} className="text-slate-400 cursor-grab" />
                                                            <div className="relative"
                                                                onMouseEnter={() => { if (menuLeaveTimer.current) clearTimeout(menuLeaveTimer.current); setOpenMenuTaskId(task.id); }}
                                                                onMouseLeave={() => { menuLeaveTimer.current = setTimeout(() => { setOpenMenuTaskId(null); setConfirmDeleteTaskId(null); }, 300); }}>
                                                                <button onPointerDown={(e) => e.stopPropagation()} className={`p-0.5 rounded-md transition-colors ${openMenuTaskId === task.id ? 'text-slate-700 bg-slate-200' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'}`}>
                                                                    <MoreHorizontal size={15} />
                                                                </button>
                                                                {openMenuTaskId === task.id && (
                                                                    <div className="absolute right-0 top-6 z-50 w-40 bg-white border border-slate-200 rounded-xl shadow-xl py-1 overflow-hidden animate-dropdownIn" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
                                                                        <button onClick={() => { setSelectedTask(task); setOpenMenuTaskId(null); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] text-slate-700 hover:bg-slate-50 transition-colors">
                                                                            <Pencil size={13} className="text-slate-400" /> Düzenle
                                                                        </button>
                                                                        <div className="h-px bg-slate-100 mx-2" />
                                                                        <button onClick={() => handleDeleteTask(task.id)} disabled={taskActionLoading}
                                                                            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] transition-colors ${confirmDeleteTaskId === task.id ? 'bg-red-50 text-red-600 font-semibold' : 'text-red-500 hover:bg-red-50'}`}>
                                                                            {taskActionLoading && confirmDeleteTaskId === task.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                                                            {confirmDeleteTaskId === task.id ? 'Sil — Emin misin?' : 'Görevi Sil'}
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <h4 className="font-semibold text-[13px] text-slate-900 mb-1.5 leading-snug group-hover:text-blue-600 transition-colors">{task.title}</h4>

                                                    {task.description && <p className="text-[11px] text-slate-500 mb-2.5 leading-relaxed line-clamp-2">{task.description}</p>}

                                                    {task.progress !== null && task.progress !== undefined && (
                                                        <div className="mb-3">
                                                            <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1.5">
                                                                <span className="flex items-center gap-1"><Clock size={12} /> İlerleme</span>
                                                                <span className="text-slate-900">{task.progress}%</span>
                                                            </div>
                                                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${task.progress}%` }} />
                                                            </div>
                                                        </div>
                                                    )}

                                                    {task.ai_suggestion && (
                                                        <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
                                                            <BrainCircuit size={14} className="text-blue-600 mt-0.5 shrink-0" />
                                                            <p className="text-[11px] text-blue-700 leading-relaxed">{task.ai_suggestion}</p>
                                                        </div>
                                                    )}

                                                    {/* ── Subtasks panel ── */}
                                                    {isSubExpanded && (
                                                        <div className="mt-2 mb-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 animate-slideDown" onPointerDown={e => e.stopPropagation()}>
                                                            {taskSubs.length === 0 && (
                                                                <p className="text-[11px] text-slate-400 text-center py-1">Henüz alt görev yok</p>
                                                            )}
                                                            {taskSubs.map(sub => (
                                                                <div key={sub.id} className="flex items-center gap-2 group/sub">
                                                                    <button onClick={() => toggleSubtaskDone(task.id, sub.id)} className="shrink-0 transition-colors">
                                                                        {sub.done
                                                                            ? <CheckCircle2 size={14} className="text-blue-500" />
                                                                            : <Square size={14} className="text-slate-300 hover:text-slate-500" />}
                                                                    </button>
                                                                    <span className={`flex-1 text-[12px] leading-snug ${sub.done ? 'line-through text-slate-400' : 'text-slate-700'}`}>{sub.text}</span>
                                                                    <button onClick={() => deleteSubtask(task.id, sub.id)} className="opacity-0 group-hover/sub:opacity-100 transition-opacity text-slate-300 hover:text-red-400">
                                                                        <X size={11} />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                            <div className="flex items-center gap-1.5 pt-1">
                                                                <input
                                                                    type="text"
                                                                    value={newSubtaskText[task.id] || ''}
                                                                    onChange={e => setNewSubtaskText(p => ({ ...p, [task.id]: e.target.value }))}
                                                                    onKeyDown={e => { if (e.key === 'Enter') addSubtask(task.id); e.stopPropagation(); }}
                                                                    onPointerDown={e => e.stopPropagation()}
                                                                    placeholder="Alt görev ekle..."
                                                                    className="flex-1 text-[11px] px-2 py-1 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-400 placeholder:text-slate-300"
                                                                />
                                                                <button onClick={() => addSubtask(task.id)} className="p-1 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors">
                                                                    <Plus size={11} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Card footer */}
                                                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200">
                                                        <div className="flex items-center gap-2">
                                                            {task.assignee_avatar
                                                                ? <Image src={task.assignee_avatar} alt={task.assignee_name ? `${task.assignee_name} (atanan kişi)` : 'Atanan kişi'} width={24} height={24} className="w-6 h-6 rounded-full border border-slate-200" unoptimized />
                                                                : <div className="w-6 h-6 rounded-full border border-slate-200 bg-slate-100 flex items-center justify-center"><User size={10} className="text-slate-400" /></div>
                                                            }
                                                            <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded flex items-center gap-1">
                                                                <Zap size={10} className="fill-amber-500 text-amber-600" /> {task.points}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2 text-slate-500">
                                                            {/* Subtask toggle */}
                                                            <button
                                                                onPointerDown={e => e.stopPropagation()}
                                                                onClick={() => toggleSubtasksPanel(task.id)}
                                                                className={`flex items-center gap-1 text-[11px] font-medium transition-colors px-1.5 py-0.5 rounded-md ${isSubExpanded ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                                                                title="Alt görevler"
                                                            >
                                                                <ListChecks size={12} />
                                                                {taskSubs.length > 0 ? `${doneSubs}/${taskSubs.length}` : ''}
                                                            </button>
                                                            {(task.comments_count ?? 0) > 0 && (
                                                                <div className="flex items-center gap-1 text-[11px] font-medium">
                                                                    <MessageSquare size={14} strokeWidth={1.5} /> <span>{task.comments_count ?? 0}</span>
                                                                </div>
                                                            )}
                                                            {(task.attachments_count ?? 0) > 0 && (
                                                                <div className="flex items-center gap-1 text-[11px] font-medium">
                                                                    <Paperclip size={14} strokeWidth={1.5} /> <span>{task.attachments_count ?? 0}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}

                                        {col.id === 'done' && tasks.filter(t => t.column_id === 'done').length > 3 && (
                                            <div className="bg-transparent border border-slate-200 border-dashed rounded-xl p-2.5 flex items-center justify-center text-slate-500 gap-2 hover:bg-slate-50 transition-colors cursor-pointer">
                                                <CheckCircle2 size={14} />
                                                <span className="text-[12px] font-medium">{tasks.filter(t => t.column_id === 'done').length - 3} görev daha gizlendi</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* ── Inline Quick Add ── */}
                                    {inlineAddColId === col.id ? (
                                        <div className="mt-2 flex items-center gap-1.5 animate-fadeIn">
                                            <input
                                                ref={inlineInputRef}
                                                type="text"
                                                value={inlineAddTitle}
                                                onChange={e => setInlineAddTitle(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') handleInlineAdd(col.id);
                                                    if (e.key === 'Escape') { setInlineAddColId(null); setInlineAddTitle(''); }
                                                }}
                                                placeholder="Görev başlığı..."
                                                className="flex-1 text-[12px] px-2.5 py-1.5 rounded-xl border border-violet-400 bg-white focus:outline-none focus:ring-2 focus:ring-violet-400/30 placeholder:text-slate-300"
                                            />
                                            <button onClick={() => handleInlineAdd(col.id)} disabled={inlineAddLoading || !inlineAddTitle.trim()} className="p-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50">
                                                {inlineAddLoading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                                            </button>
                                            <button onClick={() => { setInlineAddColId(null); setInlineAddTitle(''); }} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors">
                                                <X size={13} />
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => { setInlineAddColId(col.id); setInlineAddTitle(''); }}
                                            className="mt-2 flex items-center justify-center gap-2 p-2 text-[12px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all border border-transparent"
                                        >
                                            <Plus size={14} /> Görev Ekle
                                        </button>
                                    )}
                                </div>
                            );
                        })}

                        {/* Add Column panel */}
                        {isAddingColumn ? (
                            <div className="w-[280px] shrink-0 flex flex-col rounded-2xl border border-blue-300 bg-blue-50 p-3 animate-scaleIn">
                                <p className="text-[12px] font-semibold text-slate-700 mb-2 px-1">Yeni Sütun Adı</p>
                                <input ref={newColumnInputRef} type="text" value={newColumnTitle} onChange={e => setNewColumnTitle(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') handleAddColumn(); if (e.key === 'Escape') { setIsAddingColumn(false); setNewColumnTitle(''); } }}
                                    placeholder="Örn. İncelemede, Test..."
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400/30 mb-2" />
                                <div className="flex gap-2">
                                    <button onClick={handleAddColumn} disabled={addingColumnLoading || !newColumnTitle.trim()} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-violet-600 text-white text-[12px] font-semibold hover:bg-violet-500 transition-all disabled:opacity-50">
                                        {addingColumnLoading ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Oluştur
                                    </button>
                                    <button onClick={() => { setIsAddingColumn(false); setNewColumnTitle(''); }} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors"><X size={14} /></button>
                                </div>
                            </div>
                        ) : (
                            <button onClick={() => setIsAddingColumn(true)} className="w-[60px] shrink-0 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/50 transition-all group">
                                <Plus size={20} className="mb-1 group-hover:scale-110 transition-transform" />
                                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ writingMode: 'vertical-lr' }}>Sütun Ekle</span>
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* ── Drag preview ───────────────────────────────────── */}
            <AiTaskDialog 
                isOpen={isAiTaskModalOpen} 
                onClose={() => setIsAiTaskModalOpen(false)} 
                onTasksCreated={() => refetch()} 
            />
            {draggingTaskId && (() => {
                const t = tasks.find(t => t.id === draggingTaskId);
                if (!t) return null;
                return (
                    <div className="fixed z-[9999] pointer-events-none rotate-1 drop-shadow-2xl" style={{ top: 0, left: 0, transform: `translate(${dragPos.x}px, ${dragPos.y}px)`, willChange: 'transform', width: 300, transition: 'none' }}>
                        <div className={`bg-white border-2 border-blue-400 border-l-4 ${priorityBorderClass(t.priority)} rounded-xl p-3.5 opacity-95`}>
                            {(t.priority === 'high' || t.priority === 'urgent') && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider bg-red-50 text-red-600 px-1.5 py-0.5 rounded border border-red-200 mb-2">
                                    <AlertTriangle size={10} /> {t.priority === 'urgent' ? 'Acil' : 'Yüksek'}
                                </span>
                            )}
                            <h4 className="font-semibold text-[13px] text-slate-900 leading-snug">{t.title}</h4>
                            {t.description && <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{t.description}</p>}
                            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100">
                                {t.tags.slice(0, 2).map(tag => (
                                    <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">{tag}</span>
                                ))}
                                <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded flex items-center gap-1 ml-auto">
                                    <Zap size={10} className="fill-amber-500 text-amber-600" /> {t.points}
                                </span>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── Modals ─────────────────────────────────────────── */}
            <NewTaskModal
                isOpen={isNewTaskOpen}
                onClose={() => setIsNewTaskOpen(false)}
                onTaskCreated={(task) => { refetch(); showToast(`"${task.title}" oluşturuldu`, 'success'); }}
                columns={columns}
                defaultColumnId={defaultColumnId}
            />
            <TaskDetailModal
                task={selectedTaskForModal}
                isOpen={!!selectedTaskForModal}
                onClose={() => setSelectedTask(null)}
                onUpdated={() => { setSelectedTask(null); refetch(); }}
                columns={columns}
            />
        </div>
    );
}
