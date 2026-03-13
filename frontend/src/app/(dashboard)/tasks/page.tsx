'use client'

import { useState } from 'react';
import { MoreHorizontal, MessageSquare, Paperclip, BrainCircuit, CheckCircle2, Zap, Plus, AlertTriangle, Activity, ShieldAlert, Network, Clock, Loader2 } from 'lucide-react';
import { useMultiApi } from '@/hooks/useTasksApi';
import { tasksApi, dashboardApi, type Task, type Column } from '@/lib/tasks-api';
import NewTaskModal from '@/components/tasks/NewTaskModal';
import TaskDetailModal from '@/components/tasks/TaskDetailModal';

export default function TasksPage() {
    const { data, loading, error, refetch } = useMultiApi({
        columns: tasksApi.getColumns,
        tasks: tasksApi.getAll,
        summary: dashboardApi.getSummary,
    });

    const columns: Column[] = data.columns || [];
    const tasks: Task[] = data.tasks || [];
    const summary = data.summary;

    const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
    const [defaultColumnId, setDefaultColumnId] = useState<string | undefined>(undefined);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    const openNewTask = (columnId?: string) => {
        setDefaultColumnId(columnId);
        setIsNewTaskOpen(true);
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
                    <p className="text-zinc-400 text-sm">Veriler yüklenirken hata oluştu</p>
                    <p className="text-zinc-500 text-xs mt-1">{error}</p>
                    <p className="text-zinc-600 text-xs mt-3">FastAPI backend sunucusunun çalıştığından emin olun (port 8000)</p>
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
                <div className="bg-secondary/50 p-4 rounded-2xl border border-border flex items-center justify-between group transition-colors">
                    <div className="flex items-center gap-4">
                        <div className="bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20 text-emerald-400">
                            <Activity size={20} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">Sağlık Matrisi</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-white">{summary?.health?.score ?? '—'}</span>
                                <span className="text-[11px] font-medium text-emerald-400">{summary?.health?.trend ? `+${summary.health.trend}` : ''}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Workflow */}
                <div className="bg-secondary/50 p-4 rounded-2xl border border-border flex items-center justify-between group transition-colors">
                    <div className="flex items-center gap-4">
                        <div className="bg-blue-500/10 p-2.5 rounded-xl border border-blue-500/20 text-blue-400">
                            <Network size={20} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">İş Akışı & Bağımlılık</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-white">{summary?.bottlenecks?.count ?? '—'}</span>
                                <span className="text-[11px] font-medium text-red-400">Kritik Darboğaz</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Risk */}
                <div className="bg-secondary/50 p-4 rounded-2xl border border-border flex items-center justify-between group transition-colors">
                    <div className="flex items-center gap-4">
                        <div className="bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20 text-amber-400">
                            <ShieldAlert size={20} strokeWidth={2} />
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-0.5">Risk Simülasyonu</p>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-bold text-white">{summary?.risk?.confidence ? `%${summary.risk.confidence.replace('%', '')}` : '—'}</span>
                                <span className="text-[11px] font-medium text-zinc-500">Güven Skoru</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Kanban Board Header */}
            <div className="flex justify-between items-end mb-4 shrink-0 px-1">
                <div>
                    <h2 className="text-xl font-semibold tracking-tight text-white mb-1">Ana Görev Panosu</h2>
                    <p className="text-zinc-500 text-[13px]">Yapay zeka destekli akıllı görev yönetimi ve önceliklendirme</p>
                </div>
                <div className="flex gap-2">
                    <div className="flex -space-x-2 mr-4">
                        <img src="https://i.pravatar.cc/150?u=dev1" className="w-8 h-8 rounded-full border-2 border-[hsl(222,84%,5%)]" alt="User" />
                        <img src="https://i.pravatar.cc/150?u=dev2" className="w-8 h-8 rounded-full border-2 border-[hsl(222,84%,5%)]" alt="User" />
                        <img src="https://i.pravatar.cc/150?u=dev3" className="w-8 h-8 rounded-full border-2 border-[hsl(222,84%,5%)]" alt="User" />
                        <div className="w-8 h-8 rounded-full border-2 border-[hsl(222,84%,5%)] bg-white/10 flex items-center justify-center text-[10px] font-bold text-zinc-400">+2</div>
                    </div>
                    <button onClick={() => openNewTask()} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-[13px] font-medium hover:bg-blue-500 transition-all shadow-sm">
                        <Plus size={14} /> Yeni Görev
                    </button>
                </div>
            </div>

            {/* Kanban Board */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4">
                <div className="flex gap-4 h-full min-w-max px-1">
                    {columns.map(col => (
                        <div key={col.id} className="w-[320px] shrink-0 flex flex-col bg-white/[0.03] rounded-2xl border border-white/[0.06] p-3">
                            <div className="flex items-center justify-between mb-3 px-1">
                                <div className="flex items-center gap-2">
                                    <h3 className="text-[13px] font-semibold text-white">{col.title}</h3>
                                    <span className="text-[11px] font-medium text-zinc-400 bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                                        {col.count}
                                    </span>
                                </div>
                                <button className="text-zinc-500 hover:text-white transition-colors p-1 hover:bg-white/10 rounded-md">
                                    <MoreHorizontal size={16} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                                {tasks.filter(t => t.column_id === col.id).map(task => (
                                    <div key={task.id} onClick={() => setSelectedTask(task)}
                                        className="bg-secondary/80 border border-border rounded-xl p-3.5 hover:border-white/20 hover:bg-secondary transition-all cursor-pointer group">
                                        <div className="flex justify-between items-start mb-2.5">
                                            <div className="flex gap-1.5 flex-wrap">
                                                {task.tags.map(tag => (
                                                    <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-white/10 text-zinc-400 px-1.5 py-0.5 rounded border border-white/10">
                                                        {tag}
                                                    </span>
                                                ))}
                                                {task.priority === 'high' && (
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider bg-red-500/15 text-red-400 px-1.5 py-0.5 rounded border border-red-500/20 flex items-center gap-1">
                                                        <AlertTriangle size={10} /> Yüksek
                                                    </span>
                                                )}
                                            </div>
                                            <button className="text-zinc-600 hover:text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <MoreHorizontal size={14} />
                                            </button>
                                        </div>

                                        <h4 className="font-semibold text-[13px] text-white mb-3 leading-snug group-hover:text-blue-400 transition-colors">{task.title}</h4>

                                        {task.progress !== null && task.progress !== undefined && (
                                            <div className="mb-3">
                                                <div className="flex justify-between text-[11px] font-medium text-zinc-500 mb-1.5">
                                                    <span className="flex items-center gap-1"><Clock size={12} /> İlerleme</span>
                                                    <span className="text-white">{task.progress}%</span>
                                                </div>
                                                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${task.progress}%` }}></div>
                                                </div>
                                            </div>
                                        )}

                                        {task.ai_suggestion && (
                                            <div className="mb-3 p-2 bg-blue-500/10 border border-blue-500/15 rounded-lg flex items-start gap-2">
                                                <BrainCircuit size={14} className="text-blue-400 mt-0.5 shrink-0" />
                                                <p className="text-[11px] text-blue-300 leading-relaxed">{task.ai_suggestion}</p>
                                            </div>
                                        )}

                                        {task.ai_warning && (
                                            <div className="mb-3 p-2 bg-red-500/10 border border-red-500/15 rounded-lg flex items-start gap-2">
                                                <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
                                                <p className="text-[11px] text-red-300 leading-relaxed">{task.ai_warning}</p>
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/[0.06]">
                                            <div className="flex items-center gap-2">
                                                <img src={task.assignee_avatar ?? undefined} alt="Assignee" className="w-6 h-6 rounded-full border border-white/10" />
                                                <span className="text-[11px] font-semibold text-zinc-400 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                                                    <Zap size={10} className="fill-amber-400 text-amber-400" /> {task.points}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3 text-zinc-500">
                                                {task.comments_count > 0 && (
                                                    <div className="flex items-center gap-1 text-[11px] font-medium hover:text-zinc-300 transition-colors">
                                                        <MessageSquare size={14} strokeWidth={1.5} /> <span>{task.comments_count}</span>
                                                    </div>
                                                )}
                                                {task.attachments_count > 0 && (
                                                    <div className="flex items-center gap-1 text-[11px] font-medium hover:text-zinc-300 transition-colors">
                                                        <Paperclip size={14} strokeWidth={1.5} /> <span>{task.attachments_count}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                {col.id === 'done' && tasks.filter(t => t.column_id === 'done').length > 3 && (
                                    <div className="bg-transparent border border-white/10 border-dashed rounded-xl p-2.5 flex items-center justify-center text-zinc-500 gap-2 hover:bg-white/5 hover:text-zinc-300 transition-colors cursor-pointer">
                                        <CheckCircle2 size={14} />
                                        <span className="text-[12px] font-medium">{tasks.filter(t => t.column_id === 'done').length - 3} görev daha gizlendi</span>
                                    </div>
                                )}
                            </div>

                            <button onClick={() => openNewTask(col.id)} className="mt-2 flex items-center justify-center gap-2 p-2 text-[12px] font-medium text-zinc-500 hover:text-white hover:bg-white/10 rounded-xl transition-all border border-transparent">
                                <Plus size={14} /> Görev Ekle
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {/* Modals */}
            <NewTaskModal
                isOpen={isNewTaskOpen}
                onClose={() => setIsNewTaskOpen(false)}
                onTaskCreated={() => refetch()}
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
