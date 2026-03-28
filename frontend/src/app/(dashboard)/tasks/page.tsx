'use client'

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MoreHorizontal, MessageSquare, Paperclip, BrainCircuit, CheckCircle2, Zap, Plus, AlertTriangle, Activity, ShieldAlert, Network, Clock, Loader2, GripVertical, Columns, X, Pencil, Trash2, Check } from 'lucide-react';
import { useMultiApi } from '@/hooks/useTasksApi';
import { tasksApi, dashboardApi, type Task, type Column } from '@/lib/tasks-api';
import NewTaskModal from '@/components/tasks/NewTaskModal';
import { KanbanColumnSkeleton } from '@/components/ui/skeleton';
import TaskDetailModal from '@/components/tasks/TaskDetailModal';
import { useToast } from '@/components/shared/Toast';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useWebSocket, usePagePresence } from '@/hooks/useWebSocket';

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
    const tasks: Task[] = data.tasks || [];
    const summary = data.summary;

    // ── Real-time: announce this page ───────────────────────────────
    usePagePresence('/tasks');

    // ── Real-time: task events ──────────────────────────────────────
    useWebSocket('task.created', (payload) => {
        const task = payload as Task;
        setData((prev) => ({ ...prev, tasks: [task, ...(prev.tasks || [])] }));
    });

    useWebSocket('task.updated', (payload) => {
        const updated = payload as Task;
        setData((prev) => ({
            ...prev,
            tasks: (prev.tasks || []).map((t) => (t.id === updated.id ? updated : t)),
        }));
    });

    useWebSocket('task.moved', (payload) => {
        const { task_id, column_id } = payload as { task_id: string; column_id: string };
        setData((prev) => ({
            ...prev,
            tasks: (prev.tasks || []).map((t) =>
                t.id === task_id ? { ...t, column_id } : t,
            ),
        }));
    });

    useWebSocket('task.deleted', (payload) => {
        const { task_id } = payload as { task_id: string };
        setData((prev) => ({
            ...prev,
            tasks: (prev.tasks || []).filter((t) => t.id !== task_id),
        }));
    });

    // ── Real-time: column events ────────────────────────────────────
    useWebSocket('column.created', (payload) => {
        const col = payload as Column;
        setData((prev) => ({ ...prev, columns: [...(prev.columns || []), col] }));
    });

    useWebSocket('column.updated', (payload) => {
        const updated = payload as Column;
        setData((prev) => ({
            ...prev,
            columns: (prev.columns || []).map((c) => (c.id === updated.id ? updated : c)),
        }));
    });

    useWebSocket('column.deleted', (payload) => {
        const { col_id } = payload as { col_id: string };
        setData((prev) => ({
            ...prev,
            columns: (prev.columns || []).filter((c) => c.id !== col_id),
        }));
    });

    const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
    const [defaultColumnId, setDefaultColumnId] = useState<string | undefined>(undefined);
    const [filterPriority, setFilterPriority] = useState<string | null>(null);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // ── Add Column State ────────────────────────────────────────────
    const [isAddingColumn, setIsAddingColumn] = useState(false);
    const [newColumnTitle, setNewColumnTitle] = useState('');
    const [addingColumnLoading, setAddingColumnLoading] = useState(false);
    const newColumnInputRef = useRef<HTMLInputElement>(null);

    // ── Column actions State ─────────────────────────────────────────
    const [editingColId, setEditingColId] = useState<string | null>(null);
    const [editingColTitle, setEditingColTitle] = useState('');
    const [colActionLoading, setColActionLoading] = useState(false);
    const [confirmDeleteColId, setConfirmDeleteColId] = useState<string | null>(null);

    // ── Task Card Menu (⋯) State ─────────────────────────────────────
    const [openMenuTaskId, setOpenMenuTaskId] = useState<string | null>(null);
    const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
    const [taskActionLoading, setTaskActionLoading] = useState(false);
    const menuLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (isAddingColumn) {
            newColumnInputRef.current?.focus();
        }
    }, [isAddingColumn]);


    const handleAddColumn = async () => {
        const title = newColumnTitle.trim();
        if (!title) return;
        setAddingColumnLoading(true);
        try {
            await tasksApi.createColumn(teamId, title);
            setNewColumnTitle('');
            setIsAddingColumn(false);
            refetch();
            showToast(`"${title}" sütunu oluşturuldu`, 'success');
        } catch (err: any) {
            showToast('Sütun oluşturulurken hata oluştu', 'error');
        } finally {
            setAddingColumnLoading(false);
        }
    };

    // Close task menu on outside click
    useEffect(() => {
        if (!openMenuTaskId) return;
        const close = () => { setOpenMenuTaskId(null); setConfirmDeleteTaskId(null); };
        document.addEventListener('click', close);
        return () => document.removeEventListener('click', close);
    }, [openMenuTaskId]);

    const handleDeleteTask = async (taskId: string) => {
        if (confirmDeleteTaskId !== taskId) { setConfirmDeleteTaskId(taskId); return; }
        setTaskActionLoading(true);
        try {
            await tasksApi.delete(taskId, teamId);
            setData(prev => ({
                ...prev,
                tasks: (prev.tasks as Task[] || []).filter(t => t.id !== taskId),
            }));
            setOpenMenuTaskId(null);
            setConfirmDeleteTaskId(null);
            showToast('Görev silindi', 'success');
        } catch {
            showToast('Silme başarısız', 'error');
        } finally {
            setTaskActionLoading(false);
        }
    };

    // ── Drag & Drop State ──────────────────────────────────────────
    const [pendingMoves, setPendingMoves] = useState<Record<string, string>>({});
    const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
    const [dragOverColId, setDragOverColId] = useState<string | null>(null);
    const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
    const dragStateRef = useRef<{
        taskId: string; startX: number; startY: number;
        offX: number; offY: number; live: boolean;
    } | null>(null);
    // columnRefs: keyed by col.id, used for precise getBoundingClientRect hit-testing
    const columnRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const PRIORITY_OPTIONS = [
        { id: 'urgent', label: 'Acil', color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-300', dot: 'bg-red-500' },
        { id: 'high',   label: 'Yüksek', color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-300', dot: 'bg-orange-400' },
        { id: 'medium', label: 'Orta', color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-300', dot: 'bg-amber-400' },
        { id: 'low',    label: 'Düşük', color: 'text-slate-500', bg: 'bg-slate-50', border: 'border-slate-300', dot: 'bg-slate-400' },
    ];

    const priorityBorderClass = (priority: string) => {
        switch (priority) {
            case 'urgent': return 'border-l-red-500';
            case 'high':   return 'border-l-orange-400';
            case 'medium': return 'border-l-amber-400';
            default:       return 'border-l-transparent';
        }
    };

    const displayedTasks = tasks
        .map(t => t.id in pendingMoves ? { ...t, column_id: pendingMoves[t.id] } : t)
        .filter(t => !filterPriority || t.priority === filterPriority);

    const openNewTask = (columnId?: string) => {
        setDefaultColumnId(columnId);
        setIsNewTaskOpen(true);
    };

    // ── Column Menu Handlers ───────────────────────────────────────
    const startEditCol = (col: Column) => {
        setEditingColId(col.id);
        setEditingColTitle(col.title);
    };

    const saveEditCol = async (colId: string) => {
        const title = editingColTitle.trim();
        if (!title) return;
        setColActionLoading(true);
        try {
            await tasksApi.updateColumn(colId, teamId, { title });
            setData(prev => ({
                ...prev,
                columns: (prev.columns as Column[] || []).map(c =>
                    c.id === colId ? { ...c, title } : c
                ),
            }));
            setEditingColId(null);
            showToast('Sütun adı güncellendi', 'success');
        } catch {
            showToast('Güncelleme başarısız', 'error');
        } finally {
            setColActionLoading(false);
        }
    };

    const handleDeleteCol = async (colId: string) => {
        if (confirmDeleteColId !== colId) { setConfirmDeleteColId(colId); return; }
        setColActionLoading(true);
        try {
            await tasksApi.deleteColumn(colId, teamId);
            setConfirmDeleteColId(null);
            refetch();
            showToast('Sütun silindi', 'success');
        } catch {
            showToast('Silme başarısız', 'error');
        } finally {
            setColActionLoading(false);
        }
    };

    // ── Drag & Drop (Pointer Events) ──────────────────────────────
    // Replaces HTML5 DnD — gives precise hitboxes, no browser ghost, no img-drag conflicts.

    const getColIdAtPoint = (x: number, y: number): string | null => {
        for (const [colId, el] of Object.entries(columnRefs.current)) {
            if (!el) continue;
            const r = el.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return colId;
        }
        return null;
    };

    const handleDrop = async (taskId: string, colId: string) => {
        const task = displayedTasks.find(t => t.id === taskId);
        if (!task || task.column_id === colId) return;
        // Optimistic: show move immediately
        setPendingMoves(prev => ({ ...prev, [taskId]: colId }));
        try {
            await tasksApi.move(taskId, colId, teamId);
            // Patch local tasks data directly — no refetch, no loading spinner, no flicker
            setData(prev => ({
                ...prev,
                tasks: (prev.tasks as Task[] || []).map(t =>
                    t.id === taskId ? { ...t, column_id: colId } : t
                ),
            }));
            setPendingMoves(prev => { const m = { ...prev }; delete m[taskId]; return m; });
            const colName = columns.find(c => c.id === colId)?.title ?? colId;
            showToast(`Görev "${task.title}" → ${colName} taşındı`, 'success');
        } catch (err) {
            // Rollback optimistic update on failure
            setPendingMoves(prev => { const m = { ...prev }; delete m[taskId]; return m; });
            showToast('Görev taşıma başarısız, lütfen tekrar dene', 'error');
        }
    };

    const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>, task: Task) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        dragStateRef.current = {
            taskId: task.id,
            startX: e.clientX, startY: e.clientY,
            offX: e.clientX - rect.left, offY: e.clientY - rect.top,
            live: false,
        };

        const onMove = (ev: PointerEvent) => {
            const st = dragStateRef.current;
            if (!st) return;
            // 6px dead-zone: distinguishes a click from an intentional drag
            if (!st.live) {
                if (Math.hypot(ev.clientX - st.startX, ev.clientY - st.startY) < 6) return;
                st.live = true;
                setDraggingTaskId(st.taskId);
            }
            setDragPos({ x: ev.clientX - st.offX, y: ev.clientY - st.offY });
            setDragOverColId(getColIdAtPoint(ev.clientX, ev.clientY));
        };

        const onUp = (ev: PointerEvent) => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
            const st = dragStateRef.current;
            dragStateRef.current = null;
            if (!st) return;
            if (st.live) {
                const colId = getColIdAtPoint(ev.clientX, ev.clientY);
                if (colId) handleDrop(st.taskId, colId);
            } else {
                // Short press = click → open detail
                const t = displayedTasks.find(t => t.id === st.taskId);
                if (t) setSelectedTask(t);
            }
            setDraggingTaskId(null);
            setDragOverColId(null);
            setDragPos({ x: 0, y: 0 });
        };

        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
    };

    if (loading) {
        return (
            <div className="flex gap-4 overflow-x-auto pb-4">
                {Array.from({ length: 4 }).map((_, i) => <KanbanColumnSkeleton key={i} />)}
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <AlertTriangle size={32} className="text-red-600 mx-auto mb-2" />
                    <p className="text-slate-500 text-sm">Veriler yüklenirken hata oluştu</p>
                    <p className="text-slate-500 text-xs mt-1">{error}</p>
                    <p className="text-slate-500 text-xs mt-3">FastAPI backend sunucusunun çalıştığından emin olun (port 8000)</p>
                    <button onClick={() => refetch()} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-500 transition-colors">
                        Tekrar Dene
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            {/* Top Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 shrink-0">
                {/* Health Matrix */}
                <div onClick={() => router.push(`${wsPrefix}/health-matrix`)} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center justify-between group transition-colors cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/30">
                    <div className="flex items-center gap-4">
                        <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 text-emerald-600">
                            <Activity size={20} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">Sağlık Matrisi</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-slate-900">{summary?.health?.score ?? '—'}</span>
                                <span className="text-[11px] font-medium text-emerald-600">{summary?.health?.trend ? `+${summary.health.trend}` : ''}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Workflow */}
                <div onClick={() => router.push(`${wsPrefix}/workflow`)} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center justify-between group transition-colors cursor-pointer hover:border-blue-300 hover:bg-blue-50/30">
                    <div className="flex items-center gap-4">
                        <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-200 text-blue-600">
                            <Network size={20} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">İş Akışı & Bağımlılık</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-slate-900">{summary?.bottlenecks?.count ?? '—'}</span>
                                <span className="text-[11px] font-medium text-red-600">Kritik Darboğaz</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Risk */}
                <div onClick={() => router.push(`${wsPrefix}/risks`)} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center justify-between group transition-colors cursor-pointer hover:border-amber-300 hover:bg-amber-50/30">
                    <div className="flex items-center gap-4">
                        <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-amber-600">
                            <ShieldAlert size={20} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">Risk Simülasyonu</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-slate-900">{summary?.risk?.confidence ? `%${summary.risk.confidence.replace('%', '')}` : '—'}</span>
                                <span className="text-[11px] font-medium text-slate-500">Güven Skoru</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Kanban Board Header */}
            <div className="flex justify-between items-end mb-4 shrink-0 px-1">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight text-slate-900 mb-1">Ana Görev Panosu</h2>
                    <p className="text-slate-500 text-[13px]">Yapay zeka destekli akıllı görev yönetimi ve önceliklendirme</p>
                </div>
                <div className="flex gap-2 items-center">
                    <div className="flex -space-x-2 mr-4">
                        <img src="https://i.pravatar.cc/150?u=dev1" className="w-8 h-8 rounded-full border-2 border-slate-200" alt="User" />
                        <img src="https://i.pravatar.cc/150?u=dev2" className="w-8 h-8 rounded-full border-2 border-slate-200" alt="User" />
                        <img src="https://i.pravatar.cc/150?u=dev3" className="w-8 h-8 rounded-full border-2 border-slate-200" alt="User" />
                        <div className="w-8 h-8 rounded-full border-2 border-slate-200 bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">+2</div>
                    </div>
                    <button
                        onClick={() => setIsAddingColumn(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-[13px] font-medium hover:bg-slate-200 transition-all border border-slate-200"
                    >
                        <Columns size={14} /> Sütun Ekle
                    </button>
                    <button onClick={() => openNewTask()} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-500 transition-all shadow-sm">
                        <Plus size={14} /> Yeni Görev
                    </button>
                </div>
            </div>

            {/* Priority Filter Bar */}
            <div className="flex items-center gap-2 mb-4 shrink-0 px-1 flex-wrap">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Öncelik:</span>
                <button
                    onClick={() => setFilterPriority(null)}
                    className={`px-3 py-1 rounded-full text-[12px] font-semibold border transition-all ${!filterPriority ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'}`}
                >
                    Tümü
                </button>
                {PRIORITY_OPTIONS.map(p => (
                    <button
                        key={p.id}
                        onClick={() => setFilterPriority(filterPriority === p.id ? null : p.id)}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold border transition-all ${filterPriority === p.id ? `${p.bg} ${p.color} ${p.border}` : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'}`}
                    >
                        <span className={`w-1.5 h-1.5 rounded-full ${p.dot}`} />
                        {p.label}
                    </button>
                ))}
                {filterPriority && (
                    <span className="text-[11px] text-slate-400 ml-1">
                        — filtre aktif
                    </span>
                )}
            </div>

            {/* Kanban Board */}
            <div className="overflow-x-auto pb-4">
                <div className="flex gap-4 min-w-max px-1 items-start">
                    {columns.map(col => {
                        const colTasks = displayedTasks.filter(t => t.column_id === col.id);
                        const urgentCount = colTasks.filter(t => t.priority === 'urgent').length;
                        const highCount = colTasks.filter(t => t.priority === 'high').length;
                        const isOver = dragOverColId === col.id;

                        return (
                            <div
                                key={col.id}
                                ref={(el) => { columnRefs.current[col.id] = el; }}
                                className={`w-[285px] shrink-0 flex flex-col rounded-2xl border p-3 transition-all duration-150 max-h-[calc(100vh-360px)] min-h-[200px]
                                    ${isOver
                                        ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-300 ring-offset-1 scale-[1.01]'
                                        : 'bg-slate-50 border-slate-200'
                                    }`}
                            >
                                <div className="group/col flex items-center justify-between mb-3 px-1">
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                        {editingColId === col.id ? (
                                            <input
                                                autoFocus
                                                value={editingColTitle}
                                                onChange={e => setEditingColTitle(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') saveEditCol(col.id);
                                                    if (e.key === 'Escape') setEditingColId(null);
                                                }}
                                                onBlur={() => saveEditCol(col.id)}
                                                className="flex-1 text-[13px] font-semibold text-slate-900 bg-white border border-blue-400 rounded-lg px-2 py-0.5 focus:outline-none focus:ring-2 focus:ring-blue-400/30 min-w-0"
                                            />
                                        ) : (
                                            <>
                                                <h3 className="text-[13px] font-semibold text-slate-900 truncate">{col.title}</h3>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                                        {colTasks.length}
                                                    </span>
                                                    {urgentCount > 0 && (
                                                        <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />
                                                            {urgentCount}
                                                        </span>
                                                    )}
                                                    {highCount > 0 && (
                                                        <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 inline-block" />
                                                            {highCount}
                                                        </span>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                    {/* Column actions */}
                                    <div className="flex items-center gap-1 shrink-0">
                                        {/* Rename */}
                                        <button
                                            onClick={(e) => { e.stopPropagation(); startEditCol(col); }}
                                            title="Yeniden Adlandır"
                                            className="opacity-0 group-hover/col:opacity-100 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-all"
                                        >
                                            <Pencil size={13} />
                                        </button>
                                        {/* Delete */}
                                        {confirmDeleteColId === col.id ? (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDeleteCol(col.id); }}
                                                disabled={colActionLoading}
                                                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500 text-white text-[11px] font-bold hover:bg-red-600 transition-colors"
                                            >
                                                {colActionLoading
                                                    ? <Loader2 size={11} className="animate-spin" />
                                                    : <Check size={11} />
                                                }
                                                Sil
                                            </button>
                                        ) : (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setConfirmDeleteColId(col.id);
                                                    setTimeout(() => setConfirmDeleteColId(null), 3000);
                                                }}
                                                title="Sütunu Sil"
                                                className="opacity-0 group-hover/col:opacity-100 p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Drop zone hint when dragging over empty column */}
                                {isOver && colTasks.length === 0 && (
                                    <div className="flex-1 flex items-center justify-center border-2 border-dashed border-blue-300 rounded-xl mb-2 min-h-[80px]">
                                        <p className="text-[12px] font-medium text-blue-400">Buraya bırak</p>
                                    </div>
                                )}

                                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                                    {colTasks.map(task => {
                                        const isDragging = draggingTaskId === task.id;
                                        return (
                                            <div
                                                key={task.id}
                                                onPointerDown={(e) => handleCardPointerDown(e, task)}
                                                className={`bg-white border border-slate-200 border-l-4 ${priorityBorderClass(task.priority)} rounded-xl p-3.5 hover:border-slate-300 transition-all group select-none
                                                    ${isDragging
                                                        ? 'opacity-40 scale-95 cursor-grabbing shadow-lg ring-2 ring-blue-300'
                                                        : 'cursor-grab hover:shadow-md hover:-translate-y-0.5'
                                                    }`}
                                            >
                                                <div className="flex justify-between items-start mb-2.5">
                                                    <div className="flex gap-1.5 flex-wrap">
                                                        {task.tags.map(tag => (
                                                            <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                                                                {tag}
                                                            </span>
                                                        ))}
                                                        {task.priority && task.priority !== 'low' && (() => {
                                                            const p = PRIORITY_OPTIONS.find(o => o.id === task.priority);
                                                            if (!p) return null;
                                                            return (
                                                                <span className={`text-[10px] font-semibold uppercase tracking-wider ${p.bg} ${p.color} px-1.5 py-0.5 rounded border ${p.border} flex items-center gap-1`}>
                                                                    {task.priority === 'urgent' && <AlertTriangle size={9} />}
                                                                    {p.label}
                                                                </span>
                                                            );
                                                        })()}
                                                    </div>
                                                    {/* Drag handle + 3-dot menu */}
                                                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <GripVertical size={14} className="text-slate-400 cursor-grab" />
                                                        <div
                                                            className="relative"
                                                            onMouseEnter={() => {
                                                                if (menuLeaveTimer.current) clearTimeout(menuLeaveTimer.current)
                                                                setOpenMenuTaskId(task.id)
                                                            }}
                                                            onMouseLeave={() => {
                                                                menuLeaveTimer.current = setTimeout(() => {
                                                                    setOpenMenuTaskId(null)
                                                                    setConfirmDeleteTaskId(null)
                                                                }, 300)
                                                            }}
                                                        >
                                                            <button
                                                                onPointerDown={(e) => e.stopPropagation()}
                                                                className={`p-0.5 rounded-md transition-colors ${openMenuTaskId === task.id ? 'text-slate-700 bg-slate-200' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200'}`}
                                                            >
                                                                <MoreHorizontal size={15} />
                                                            </button>
                                                            {openMenuTaskId === task.id && (
                                                                <div
                                                                    className="absolute right-0 top-6 z-50 w-40 bg-white border border-slate-200 rounded-xl shadow-xl py-1 overflow-hidden"
                                                                    onPointerDown={(e) => e.stopPropagation()}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    <button
                                                                        onClick={() => { setSelectedTask(task); setOpenMenuTaskId(null); }}
                                                                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] text-slate-700 hover:bg-slate-50 transition-colors"
                                                                    >
                                                                        <Pencil size={13} className="text-slate-400" /> Düzenle
                                                                    </button>
                                                                    <div className="h-px bg-slate-100 mx-2" />
                                                                    <button
                                                                        onClick={() => handleDeleteTask(task.id)}
                                                                        disabled={taskActionLoading}
                                                                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-[13px] transition-colors ${
                                                                            confirmDeleteTaskId === task.id
                                                                                ? 'bg-red-50 text-red-600 font-semibold'
                                                                                : 'text-red-500 hover:bg-red-50'
                                                                        }`}
                                                                    >
                                                                        {taskActionLoading && confirmDeleteTaskId === task.id
                                                                            ? <Loader2 size={13} className="animate-spin" />
                                                                            : <Trash2 size={13} />
                                                                        }
                                                                        {confirmDeleteTaskId === task.id ? 'Sil — Emin misin?' : 'Görevi Sil'}
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <h4 className="font-semibold text-[13px] text-slate-900 mb-1.5 leading-snug group-hover:text-blue-600 transition-colors">{task.title}</h4>

                                                {/* Description preview */}
                                                {task.description && (
                                                    <p className="text-[11px] text-slate-500 mb-2.5 leading-relaxed line-clamp-2">{task.description}</p>
                                                )}

                                                {task.progress !== null && task.progress !== undefined && (
                                                    <div className="mb-3">
                                                        <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1.5">
                                                            <span className="flex items-center gap-1"><Clock size={12} /> İlerleme</span>
                                                            <span className="text-slate-900">{task.progress}%</span>
                                                        </div>
                                                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${task.progress}%` }}></div>
                                                        </div>
                                                    </div>
                                                )}

                                                {task.ai_suggestion && (
                                                    <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
                                                        <BrainCircuit size={14} className="text-blue-600 mt-0.5 shrink-0" />
                                                        <p className="text-[11px] text-blue-300 leading-relaxed">{task.ai_suggestion}</p>
                                                    </div>
                                                )}

                                                {task.ai_warning && (
                                                    <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                                                        <AlertTriangle size={14} className="text-red-600 mt-0.5 shrink-0" />
                                                        <p className="text-[11px] text-red-300 leading-relaxed">{task.ai_warning}</p>
                                                    </div>
                                                )}

                                                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200">
                                                    <div className="flex items-center gap-2">
                                                        <img src={task.assignee_avatar ?? undefined} alt="Assignee" draggable={false} className="w-6 h-6 rounded-full border border-slate-200" />
                                                        <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded flex items-center gap-1">
                                                            <Zap size={10} className="fill-amber-500 text-amber-600" /> {task.points}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-slate-500">
                                                        {task.comments_count > 0 && (
                                                            <div className="flex items-center gap-1 text-[11px] font-medium hover:text-slate-600 transition-colors">
                                                                <MessageSquare size={14} strokeWidth={1.5} /> <span>{task.comments_count}</span>
                                                            </div>
                                                        )}
                                                        {task.attachments_count > 0 && (
                                                            <div className="flex items-center gap-1 text-[11px] font-medium hover:text-slate-600 transition-colors">
                                                                <Paperclip size={14} strokeWidth={1.5} /> <span>{task.attachments_count}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {col.id === 'done' && tasks.filter(t => t.column_id === 'done').length > 3 && (
                                        <div className="bg-transparent border border-slate-200 border-dashed rounded-xl p-2.5 flex items-center justify-center text-slate-500 gap-2 hover:bg-slate-50 hover:text-slate-600 transition-colors cursor-pointer">
                                            <CheckCircle2 size={14} />
                                            <span className="text-[12px] font-medium">{tasks.filter(t => t.column_id === 'done').length - 3} görev daha gizlendi</span>
                                        </div>
                                    )}
                                </div>

                                <button onClick={() => openNewTask(col.id)} className="mt-2 flex items-center justify-center gap-2 p-2 text-[12px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all border border-transparent">
                                    <Plus size={14} /> Görev Ekle
                                </button>
                            </div>
                        );
                    })}

                    {/* Add Column panel */}
                    {isAddingColumn ? (
                        <div className="w-[280px] shrink-0 flex flex-col rounded-2xl border border-blue-300 bg-blue-50 p-3">
                            <p className="text-[12px] font-semibold text-slate-700 mb-2 px-1">Yeni Sütun Adı</p>
                            <input
                                ref={newColumnInputRef}
                                type="text"
                                value={newColumnTitle}
                                onChange={e => setNewColumnTitle(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') handleAddColumn();
                                    if (e.key === 'Escape') { setIsAddingColumn(false); setNewColumnTitle(''); }
                                }}
                                placeholder="Örn. İncelemede, Test..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/30 mb-2"
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={handleAddColumn}
                                    disabled={addingColumnLoading || !newColumnTitle.trim()}
                                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-blue-600 text-white text-[12px] font-semibold hover:bg-blue-500 transition-all disabled:opacity-50"
                                >
                                    {addingColumnLoading ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                                    Oluştur
                                </button>
                                <button
                                    onClick={() => { setIsAddingColumn(false); setNewColumnTitle(''); }}
                                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => setIsAddingColumn(true)}
                            className="w-[60px] shrink-0 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/50 transition-all group"
                        >
                            <Plus size={20} className="mb-1 group-hover:scale-110 transition-transform" />
                            <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ writingMode: 'vertical-lr' }}>Sütun Ekle</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Floating drag preview — follows pointer, pointer-events-none so it doesn't block hit-testing */}
            {draggingTaskId && (() => {
                const t = tasks.find(t => t.id === draggingTaskId);
                if (!t) return null;
                return (
                    <div
                        className="fixed z-[9999] pointer-events-none rotate-1 drop-shadow-2xl"
                        style={{ left: dragPos.x, top: dragPos.y, width: 300, transition: 'none' }}
                    >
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

            {/* Modals */}
            <NewTaskModal
                isOpen={isNewTaskOpen}
                onClose={() => setIsNewTaskOpen(false)}
                onTaskCreated={(task: Task) => {
                    refetch();
                    showToast(`"${task.title}" oluşturuldu`, 'success');
                }}
                columns={columns}
                defaultColumnId={defaultColumnId}
            />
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
