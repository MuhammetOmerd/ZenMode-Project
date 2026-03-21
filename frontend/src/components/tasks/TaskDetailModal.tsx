'use client'

import React, { useState, useEffect } from 'react';
import { X, Trash2, Save, ArrowRight, Zap, Clock, AlertTriangle, Tag, MessageSquare, Paperclip, BrainCircuit, Loader2, CheckCircle2, FileText } from 'lucide-react';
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
    { value: 'low', label: 'Düşük', active: 'bg-blue-100 text-blue-700 border-blue-300', inactive: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50' },
    { value: 'medium', label: 'Orta', active: 'bg-amber-100 text-amber-700 border-amber-300', inactive: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50' },
    { value: 'high', label: 'Yüksek', active: 'bg-red-100 text-red-700 border-red-300', inactive: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

export default function TaskDetailModal({ task, isOpen, onClose, onUpdated, columns }: TaskDetailModalProps) {
    const { activeWorkspace } = useWorkspaceStore();
    const [isEditing, setIsEditing] = useState(false);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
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
            setDescription(task.description || '');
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
            await tasksApi.update(task.id, {
                title,
                description: description.trim() || undefined,
                column_id: columnId,
                priority,
                points,
                progress,
                tags: selectedTags
            }, teamId);
            setSuccessMsg('Görev güncellendi!');
            setIsEditing(false);
            onUpdated();
            requestAnimationFrame(() => { setTimeout(() => setSuccessMsg(''), 1500); });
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
            onUpdated();
            requestAnimationFrame(() => { setTimeout(() => setSuccessMsg(''), 1500); });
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

    const priorityBadge =
        priority === 'high' ? 'bg-red-100 text-red-700 border-red-200' :
        priority === 'medium' ? 'bg-amber-100 text-amber-700 border-amber-200' :
        'bg-blue-100 text-blue-700 border-blue-200';

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') { if (isEditing) setIsEditing(false); else onClose(); }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onKeyDown={handleKeyDown}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

            <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border uppercase tracking-wider ${priorityBadge}`}>
                            {priority === 'high' ? 'Yüksek' : priority === 'medium' ? 'Orta' : 'Düşük'}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-lg">
                            {currentColumn?.title || columnId}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        {!isEditing ? (
                            <button onClick={() => setIsEditing(true)} className="px-3 py-1.5 text-[12px] font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">
                                Düzenle
                            </button>
                        ) : (
                            <button onClick={() => setIsEditing(false)} className="px-3 py-1.5 text-[12px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors">
                                İptal
                            </button>
                        )}
                        <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Success toast */}
                {successMsg && (
                    <div className="mx-6 mt-3 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2">
                        <CheckCircle2 size={14} className="text-emerald-500" />
                        <span className="text-[12px] font-medium text-emerald-700">{successMsg}</span>
                    </div>
                )}

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                    {/* Title */}
                    {isEditing ? (
                        <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                            className="w-full text-xl font-semibold text-slate-900 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                            autoFocus />
                    ) : (
                        <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
                    )}

                    {/* Description */}
                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                            <FileText size={11} /> Açıklama
                        </label>
                        {isEditing ? (
                            <textarea
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                placeholder="Görev hakkında detaylı açıklama ekleyin..."
                                rows={4}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all resize-none"
                            />
                        ) : description ? (
                            <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5">
                                {description}
                            </p>
                        ) : (
                            <p className="text-[12px] text-slate-400 italic px-1">Henüz açıklama eklenmemiş.</p>
                        )}
                    </div>

                    {/* Meta chips */}
                    <div className="flex flex-wrap gap-2">
                        <div className="flex items-center gap-1.5 text-[12px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                            <Zap size={12} className="text-amber-500" /> <strong className="text-slate-900">{points}</strong> puan
                        </div>
                        {task.assignee_avatar && (
                            <div className="flex items-center gap-1.5 text-[12px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                <img src={task.assignee_avatar} className="w-4 h-4 rounded-full" alt="" /> Atanan kişi
                            </div>
                        )}
                        {(task.comments_count ?? 0) > 0 && (
                            <div className="flex items-center gap-1.5 text-[12px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                <MessageSquare size={12} /> {task.comments_count} yorum
                            </div>
                        )}
                        {(task.attachments_count ?? 0) > 0 && (
                            <div className="flex items-center gap-1.5 text-[12px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                <Paperclip size={12} /> {task.attachments_count} ek
                            </div>
                        )}
                        <div className="flex items-center gap-1.5 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                            <Clock size={12} /> {new Date(task.created_at).toLocaleDateString('tr-TR')}
                        </div>
                    </div>

                    {/* AI Insights */}
                    {task.ai_suggestion && (
                        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-2.5">
                            <BrainCircuit size={16} className="text-blue-500 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wider mb-1">YZ Önerisi</p>
                                <p className="text-[12px] text-blue-700 leading-relaxed">{task.ai_suggestion}</p>
                            </div>
                        </div>
                    )}
                    {task.ai_warning && (
                        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5">
                            <AlertTriangle size={16} className="text-red-500 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-[11px] font-bold text-red-600 uppercase tracking-wider mb-1">YZ Uyarısı</p>
                                <p className="text-[12px] text-red-700 leading-relaxed">{task.ai_warning}</p>
                            </div>
                        </div>
                    )}

                    {/* Progress */}
                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                            <Clock size={11} /> İlerleme — {isEditing ? progress : (task.progress ?? 0)}%
                        </label>
                        {isEditing ? (
                            <input type="range" min={0} max={100} value={progress}
                                onChange={e => setProgress(Number(e.target.value))}
                                className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-500" />
                        ) : (
                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${task.progress ?? 0}%` }}></div>
                            </div>
                        )}
                    </div>

                    {/* Move to column (view mode) */}
                    {!isEditing && (
                        <div>
                            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-2 block">
                                <ArrowRight size={11} className="inline mr-1" /> Kolona Taşı
                            </label>
                            <div className="flex gap-2 flex-wrap">
                                {columns.map(col => (
                                    <button key={col.id} onClick={() => col.id !== columnId && handleMove(col.id)}
                                        className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold border transition-all ${
                                            col.id === columnId
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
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
                                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 block">Kolon</label>
                                <select value={columnId} onChange={e => setColumnId(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400">
                                    {columns.map(col => (
                                        <option key={col.id} value={col.id}>{col.title}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 block">Öncelik</label>
                                    <div className="flex gap-2">
                                        {PRIORITY_OPTIONS.map(opt => (
                                            <button key={opt.value} onClick={() => setPriority(opt.value)}
                                                className={`flex-1 py-2 rounded-xl text-[11px] font-semibold border transition-all ${priority === opt.value ? opt.active : opt.inactive}`}>
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 block">Puan</label>
                                    <input type="number" value={points} onChange={e => setPoints(Math.max(0, Number(e.target.value)))} min={0}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400" />
                                </div>
                            </div>
                            <div>
                                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                                    <Tag size={11} /> Etiketler
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {TAG_PRESETS.map(tag => (
                                        <button key={tag} onClick={() => toggleTag(tag)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${
                                                selectedTags.includes(tag)
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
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
                            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                                <Tag size={11} /> Etiketler
                            </label>
                            <div className="flex gap-1.5 flex-wrap">
                                {selectedTags.map(tag => (
                                    <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-1 rounded-lg border border-slate-200">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100">
                    <button onClick={handleDelete} disabled={deleting}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-semibold transition-all ${
                            confirmDelete
                                ? 'bg-red-600 text-white hover:bg-red-700 shadow-sm'
                                : 'text-red-500 hover:bg-red-50 border border-transparent hover:border-red-200'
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
