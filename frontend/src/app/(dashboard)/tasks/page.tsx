'use client'

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MoreHorizontal, MessageSquare, Paperclip, BrainCircuit, CheckCircle2, Zap, Plus, AlertTriangle, Activity, ShieldAlert, Network, Clock, Loader2, GripVertical } from 'lucide-react';
import { useMultiApi } from '@/hooks/useTasksApi';
import { tasksApi, dashboardApi, type Task, type Column } from '@/lib/tasks-api';
import NewTaskModal from '@/components/tasks/NewTaskModal';
import TaskDetailModal from '@/components/tasks/TaskDetailModal';
import { useToast } from '@/components/shared/Toast';
import { useWorkspaceStore } from '@/stores/workspace-store';

export default function TasksPage() {
    const { showToast } = useToast();
    const router = useRouter();
    const { activeWorkspace } = useWorkspaceStore();
    const wsPrefix = activeWorkspace ? `/w/${activeWorkspace.id}` : '';
    const teamId = activeWorkspace?.id || '';
    const { data, loading, error, refetch } = useMultiApi({
        columns: () => tasksApi.getColumns(teamId),
        tasks: () => tasksApi.getAll(teamId),
        summary: () => dashboardApi.getSummary(teamId),
    });

    const columns: Column[] = data.columns || [];
    const tasks: Task[] = data.tasks || [];
    const summary = data.summary;

    const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
    const [defaultColumnId, setDefaultColumnId] = useState<string | undefined>(undefined);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // ── Drag & Drop State ──────────────────────────────────────────
    // pendingMoves: { [taskId]: newColumnId } — optimistic updates while API call is in flight
    const [pendingMoves, setPendingMoves] = useState<Record<string, string>>({});
    const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
    const [dragOverColId, setDragOverColId] = useState<string | null>(null);

    // Derive displayed tasks: apply any pending moves on top of server data
    const displayedTasks = tasks.map(t =>
        t.id in pendingMoves ? { ...t, column_id: pendingMoves[t.id] } : t
    );

    const openNewTask = (columnId?: string) => {
        setDefaultColumnId(columnId);
        setIsNewTaskOpen(true);
    };

    // ── Drag Handlers ──────────────────────────────────────────────
    const handleDragStart = (e: React.DragEvent, taskId: string) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', taskId);
        setDraggingTaskId(taskId);
    };

    const handleDragEnd = () => {
        setDraggingTaskId(null);
        setDragOverColId(null);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDragEnter = (e: React.DragEvent, colId: string) => {
        e.preventDefault();
        setDragOverColId(colId);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        // Only clear highlight when truly leaving the column (not just entering a child)
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setDragOverColId(null);
        }
    };

    const handleDrop = async (e: React.DragEvent, colId: string) => {
        e.preventDefault();
        const taskId = e.dataTransfer.getData('text/plain');
        setDragOverColId(null);
        setDraggingTaskId(null);
        if (!taskId || !colId) return;

        const task = displayedTasks.find(t => t.id === taskId);
        if (!task || task.column_id === colId) return;

        // Optimistic update — reflect move instantly in UI without waiting for API
        setPendingMoves(prev => ({ ...prev, [taskId]: colId }));

        try {
            await tasksApi.move(taskId, colId, teamId);
            // Clear pending move and sync with server
            setPendingMoves(prev => { const m = { ...prev }; delete m[taskId]; return m; });
            refetch();
            const colName = columns.find(c => c.id === colId)?.title ?? colId;
            showToast(`Görev "${task.title}" → ${colName} taşındı`, 'success');
        } catch (err) {
            // Rollback on failure
            setPendingMoves(prev => { const m = { ...prev }; delete m[taskId]; return m; });
            showToast('Görev taşıma başarısız, lütfen tekrar dene', 'error');
            console.error('Görev taşıma başarısız:', err);
        }
    };

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <Loader2 className="animate-spin text-slate-500" size={32} />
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
                <div onClick={() => router.push(`${wsPrefix}/health-matrix`)} className="bg-secondary/50 p-4 rounded-2xl border border-border flex items-center justify-between group transition-colors cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/30">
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
                <div onClick={() => router.push(`${wsPrefix}/workflow`)} className="bg-secondary/50 p-4 rounded-2xl border border-border flex items-center justify-between group transition-colors cursor-pointer hover:border-blue-300 hover:bg-blue-50/30">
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
                <div onClick={() => router.push(`${wsPrefix}/risks`)} className="bg-secondary/50 p-4 rounded-2xl border border-border flex items-center justify-between group transition-colors cursor-pointer hover:border-amber-300 hover:bg-amber-50/30">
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
                <div className="flex gap-2">
                    <div className="flex -space-x-2 mr-4">
                        <img src="https://i.pravatar.cc/150?u=dev1" className="w-8 h-8 rounded-full border-2 border-slate-200" alt="User" />
                        <img src="https://i.pravatar.cc/150?u=dev2" className="w-8 h-8 rounded-full border-2 border-slate-200" alt="User" />
                        <img src="https://i.pravatar.cc/150?u=dev3" className="w-8 h-8 rounded-full border-2 border-slate-200" alt="User" />
                        <div className="w-8 h-8 rounded-full border-2 border-slate-200 bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500">+2</div>
                    </div>
                    <button onClick={() => openNewTask()} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-500 transition-all shadow-sm">
                        <Plus size={14} /> Yeni Görev
                    </button>
                </div>
            </div>

            {/* Kanban Board */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
                <div className="flex gap-4 h-full min-w-max px-1">
                    {columns.map(col => {
                        const colTasks = displayedTasks.filter(t => t.column_id === col.id);
                        const isOver = dragOverColId === col.id;

                        return (
                            <div
                                key={col.id}
                                className={`w-[320px] shrink-0 flex flex-col rounded-2xl border p-3 transition-all duration-150
                                    ${isOver
                                        ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-300 ring-offset-1 scale-[1.01]'
                                        : 'bg-slate-50 border-slate-200'
                                    }`}
                                onDragOver={handleDragOver}
                                onDragEnter={(e) => handleDragEnter(e, col.id)}
                                onDragLeave={handleDragLeave}
                                onDrop={(e) => handleDrop(e, col.id)}
                            >
                                <div className="flex items-center justify-between mb-3 px-1">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-[13px] font-semibold text-slate-900">{col.title}</h3>
                                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                            {colTasks.length}
                                        </span>
                                    </div>
                                    <button className="text-slate-500 hover:text-slate-900 transition-colors p-1 hover:bg-slate-100 rounded-md">
                                        <MoreHorizontal size={16} />
                                    </button>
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
                                                draggable
                                                onDragStart={(e) => handleDragStart(e, task.id)}
                                                onDragEnd={handleDragEnd}
                                                onClick={() => !draggingTaskId && setSelectedTask(task)}
                                                className={`bg-secondary/80 border border-border rounded-xl p-3.5 hover:border-slate-300 hover:bg-secondary transition-all group select-none
                                                    ${isDragging
                                                        ? 'opacity-40 scale-95 cursor-grabbing shadow-lg'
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
                                                        {task.priority === 'high' && (
                                                            <span className="text-[10px] font-semibold uppercase tracking-wider bg-red-50 text-red-600 px-1.5 py-0.5 rounded border border-red-200 flex items-center gap-1">
                                                                <AlertTriangle size={10} /> Yüksek
                                                            </span>
                                                        )}
                                                    </div>
                                                    {/* Drag handle icon */}
                                                    <GripVertical size={14} className="text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 cursor-grab" />
                                                </div>

                                                <h4 className="font-semibold text-[13px] text-slate-900 mb-3 leading-snug group-hover:text-blue-600 transition-colors">{task.title}</h4>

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
                                                        <img src={task.assignee_avatar ?? undefined} alt="Assignee" className="w-6 h-6 rounded-full border border-slate-200" />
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
                </div>
            </div>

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
