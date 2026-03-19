'use client'

import React, { useState, useEffect } from 'react';
import { X, Trash2, Save, ArrowRight, Zap, Clock, AlertTriangle, Tag, MessageSquare, Paperclip, BrainCircuit, Loader2, CheckCircle2 } from 'lucide-react';
import { tasksApi, type Task, type Column } from '@/lib/tasks-api';
import { useWorkspaceStore } from '@/stores/workspace-store';

interface TaskDetailModalProps {
    task: Task | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: () => void;
    columns: Column[];
}

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Düşük', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    { value: 'medium', label: 'Orta', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    { value: 'high', label: 'Yüksek', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

export default function TaskDetailModal({ task, isOpen, onClose, onUpdated, columns }: TaskDetailModalProps) {
    const { activeWorkspace } = useWorkspaceStore();
    const [isEditing, setIsEditing] = useState(false);
    const [title, setTitle] = useState('');
    const [columnId, setColumnId] = useState('');
    const [priority, setPriority] = useState('medium');
    const [points, setPoints] = useState(0);
    const [progress, setProgress] = useState(0);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');

    useEffect(() => {
        if (task) {
            setTitle(task.title);
            setColumnId(task.column_id);
            setPriority(task.priority);
            setPoints(task.points);
            setProgress(task.progress ?? 0);
            setSelectedTags(task.tags || []);
            setIsEditing(false);
            setConfirmDelete(false);
            setSuccessMsg('');
        }
    }, [task]);

    if (!isOpen || !task) return null;

    const toggleTag = (tag: string) => {
        setSelectedTags(prev =>
            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
        );
    };

    const handleSave = async () => {
        setSaving(true);
        const teamId = activeWorkspace?.id || '';
        try {
            await tasksApi.update(task.id, { title, column_id: columnId, priority, points, progress, tags: selectedTags }, teamId);
            setSuccessMsg('Görev güncellendi!');
            setIsEditing(false);
            // Execute parent callback and reset success after brief notification
            onUpdated();
            requestAnimationFrame(() => {
                setTimeout(() => setSuccessMsg(''), 1000);
            });
        } catch (err: any) {
            alert(err.message || 'Güncelleme başarısız');
        } finally {
            setSaving(false);
        }
    };

    const handleMove = async (newColumnId: string) => {
        const teamId = activeWorkspace?.id || '';
        try {
            await tasksApi.move(task.id, newColumnId, teamId);
            setColumnId(newColumnId);
            setSuccessMsg('Görev taşındı!');
            // Execute parent callback and reset success after brief notification
            onUpdated();
            requestAnimationFrame(() => {
                setTimeout(() => setSuccessMsg(''), 1000);
            });
        } catch (err: any) {
            alert(err.message || 'Taşıma başarısız');
        }
    };

    const handleDelete = async () => {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        setDeleting(true);
        const teamId = activeWorkspace?.id || '';
        try {
            await tasksApi.delete(task.id, teamId);
            onUpdated();
            onClose();
        } catch (err: any) {
            alert(err.message || 'Silme başarısız');
        } finally {
            setDeleting(false);
        }
    };

    const currentColumn = columns.find(c => c.id === columnId);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            if (isEditing) setIsEditing(false);
            else onClose();
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onKeyDown={handleKeyDown}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

            <div className="relative bg-[hsl(222,84%,6%)] rounded-2xl shadow-2xl border border-white/10 w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-3">
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${
                            priority === 'high' ? 'bg-red-500/20 text-red-400 border-red-500/30' :
                            priority === 'medium' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' :
                            'bg-blue-500/20 text-blue-400 border-blue-500/30'
                        } uppercase tracking-wider`}>
                            {priority === 'high' ? 'Yüksek' : priority === 'medium' ? 'Orta' : 'Düşük'}
                        </span>
                        <span className="text-[11px] font-medium text-zinc-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg">
                            {currentColumn?.title || columnId}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        {!isEditing ? (
                            <button onClick={() => setIsEditing(true)} className="px-3 py-1.5 text-[12px] font-semibold text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-lg hover:bg-blue-500/20 transition-colors">
                                Düzenle
                            </button>
                        ) : (
                            <button onClick={() => setIsEditing(false)} className="px-3 py-1.5 text-[12px] font-semibold text-zinc-400 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-colors">
                                İptal
                            </button>
                        )}
                        <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Success toast */}
                {successMsg && (
                    <div className="mx-5 mt-3 p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2">
                        <CheckCircle2 size={14} className="text-emerald-400" />
                        <span className="text-[12px] font-medium text-emerald-400">{successMsg}</span>
                    </div>
                )}

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    {/* Title */}
                    {isEditing ? (
                        <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                            className="w-full text-xl font-semibold text-white px-3 py-2 rounded-xl border border-white/10 bg-white/5 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                            autoFocus />
                    ) : (
                        <h2 className="text-xl font-semibold text-white">{title}</h2>
                    )}

                    {/* Meta */}
                    <div className="flex flex-wrap gap-3">
                        <div className="flex items-center gap-1.5 text-[12px] text-zinc-400 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
                            <Zap size={12} className="text-amber-400" /> <strong className="text-white">{points}</strong> puan
                        </div>
                        {task.assignee_avatar && (
                            <div className="flex items-center gap-1.5 text-[12px] text-zinc-400 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
                                <img src={task.assignee_avatar} className="w-4 h-4 rounded-full" alt="" /> Atanan kişi
                            </div>
                        )}
                        {task.comments_count > 0 && (
                            <div className="flex items-center gap-1.5 text-[12px] text-zinc-400 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
                                <MessageSquare size={12} /> {task.comments_count} yorum
                            </div>
                        )}
                        {task.attachments_count > 0 && (
                            <div className="flex items-center gap-1.5 text-[12px] text-zinc-400 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
                                <Paperclip size={12} /> {task.attachments_count} ek
                            </div>
                        )}
                        <div className="flex items-center gap-1.5 text-[12px] text-zinc-500 bg-white/5 border border-white/10 px-2.5 py-1.5 rounded-lg">
                            <Clock size={12} /> {new Date(task.created_at).toLocaleDateString('tr-TR')}
                        </div>
                    </div>

                    {/* AI Insights */}
                    {task.ai_suggestion && (
                        <div className="p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-start gap-2.5">
                            <BrainCircuit size={16} className="text-blue-400 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-[11px] font-bold text-blue-400 uppercase tracking-wider mb-1">YZ Önerisi</p>
                                <p className="text-[12px] text-blue-300 leading-relaxed">{task.ai_suggestion}</p>
                            </div>
                        </div>
                    )}
                    {task.ai_warning && (
                        <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2.5">
                            <AlertTriangle size={16} className="text-red-400 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-[11px] font-bold text-red-400 uppercase tracking-wider mb-1">YZ Uyarısı</p>
                                <p className="text-[12px] text-red-300 leading-relaxed">{task.ai_warning}</p>
                            </div>
                        </div>
                    )}

                    {/* Progress */}
                    <div>
                        <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                            <Clock size={12} /> İlerleme — {isEditing ? progress : (task.progress ?? 0)}%
                        </label>
                        {isEditing ? (
                            <input type="range" min={0} max={100} value={progress}
                                onChange={e => setProgress(Number(e.target.value))}
                                className="w-full h-2 bg-white/10 rounded-full appearance-none cursor-pointer accent-blue-500" />
                        ) : (
                            <div className="h-2.5 w-full bg-white/10 rounded-full overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${task.progress ?? 0}%` }}></div>
                            </div>
                        )}
                    </div>

                    {/* Move to column (view mode) */}
                    {!isEditing && (
                        <div>
                            <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-2 block">
                                <ArrowRight size={12} className="inline mr-1" /> Kolona Taşı
                            </label>
                            <div className="flex gap-2 flex-wrap">
                                {columns.map(col => (
                                    <button key={col.id} onClick={() => col.id !== columnId && handleMove(col.id)}
                                        className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold border transition-all ${
                                            col.id === columnId
                                                ? 'bg-blue-600 text-white border-blue-500'
                                                : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10 hover:border-white/20'
                                        }`}>
                                        {col.title}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Edit-mode fields */}
                    {isEditing && (
                        <>
                            <div>
                                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5 block">Kolon</label>
                                <select value={columnId} onChange={e => setColumnId(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-white/5 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30">
                                    {columns.map(col => (
                                        <option key={col.id} value={col.id} className="bg-[hsl(222,84%,6%)]">{col.title}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5 block">Öncelik</label>
                                    <div className="flex gap-2">
                                        {PRIORITY_OPTIONS.map(opt => (
                                            <button key={opt.value} onClick={() => setPriority(opt.value)}
                                                className={`flex-1 py-2 rounded-xl text-[11px] font-semibold border transition-all ${
                                                    priority === opt.value
                                                        ? `${opt.color} ring-2 ring-offset-1 ring-offset-[hsl(222,84%,6%)] ring-blue-500/30`
                                                        : 'bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10'
                                                }`}>
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5 block">Puan</label>
                                    <input type="number" value={points} onChange={e => setPoints(Math.max(0, Number(e.target.value)))} min={0}
                                        className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30" />
                                </div>
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                                    <Tag size={12} /> Etiketler
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {TAG_PRESETS.map(tag => (
                                        <button key={tag} onClick={() => toggleTag(tag)}
                                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                                                selectedTags.includes(tag)
                                                    ? 'bg-blue-600 text-white border-blue-500'
                                                    : 'bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10'
                                            }`}>
                                            {tag}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Tags (view mode) */}
                    {!isEditing && selectedTags.length > 0 && (
                        <div>
                            <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                                <Tag size={12} /> Etiketler
                            </label>
                            <div className="flex gap-1.5 flex-wrap">
                                {selectedTags.map(tag => (
                                    <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-white/10 text-zinc-300 px-2 py-1 rounded-lg border border-white/10">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between p-5 border-t border-white/10 shrink-0">
                    <button onClick={handleDelete} disabled={deleting}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-semibold transition-all ${
                            confirmDelete
                                ? 'bg-red-600 text-white hover:bg-red-700'
                                : 'text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20'
                        }`}>
                        {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        {confirmDelete ? 'Silmeyi Onayla' : 'Sil'}
                    </button>
                    <div className="flex gap-3">
                        {isEditing && (
                            <button onClick={handleSave} disabled={saving || !title.trim()}
                                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[13px] font-medium hover:bg-blue-500 transition-all shadow-sm disabled:opacity-50">
                                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                Kaydet
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
