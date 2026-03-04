import React, { useState, useEffect } from 'react';
import { X, Trash2, Save, ArrowRight, Zap, Clock, AlertTriangle, Tag, User, MessageSquare, Paperclip, BrainCircuit, Loader2, CheckCircle2 } from 'lucide-react';
import { tasksApi, type Task, type Column } from '../lib/api';

interface TaskDetailModalProps {
    task: Task | null;
    isOpen: boolean;
    onClose: () => void;
    onUpdated: () => void;
    columns: Column[];
}

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Düşük', color: 'bg-blue-100 text-blue-700 border-blue-200' },
    { value: 'medium', label: 'Orta', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    { value: 'high', label: 'Yüksek', color: 'bg-red-100 text-red-700 border-red-200' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

export default function TaskDetailModal({ task, isOpen, onClose, onUpdated, columns }: TaskDetailModalProps) {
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
        try {
            await tasksApi.update(task.id, {
                title,
                column_id: columnId,
                priority,
                points,
                progress,
                tags: selectedTags,
            });
            setSuccessMsg('Görev güncellendi!');
            setIsEditing(false);
            setTimeout(() => {
                setSuccessMsg('');
                onUpdated();
            }, 800);
        } catch (err: any) {
            alert(err.message || 'Güncelleme başarısız');
        } finally {
            setSaving(false);
        }
    };

    const handleMove = async (newColumnId: string) => {
        try {
            await tasksApi.move(task.id, newColumnId);
            setColumnId(newColumnId);
            setSuccessMsg('Görev taşındı!');
            setTimeout(() => {
                setSuccessMsg('');
                onUpdated();
            }, 800);
        } catch (err: any) {
            alert(err.message || 'Taşıma başarısız');
        }
    };

    const handleDelete = async () => {
        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }
        setDeleting(true);
        try {
            await tasksApi.delete(task.id);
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
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

            <div className="relative bg-white rounded-2xl shadow-2xl border border-zinc-200/80 w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-zinc-100 shrink-0">
                    <div className="flex items-center gap-3">
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${priority === 'high' ? 'bg-red-50 text-red-600 border-red-100' :
                                priority === 'medium' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                    'bg-blue-50 text-blue-600 border-blue-100'
                            } uppercase tracking-wider`}>
                            {priority === 'high' ? 'Yüksek' : priority === 'medium' ? 'Orta' : 'Düşük'}
                        </span>
                        <span className="text-[11px] font-medium text-zinc-400 bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded-lg">
                            {currentColumn?.title || columnId}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        {!isEditing ? (
                            <button
                                onClick={() => setIsEditing(true)}
                                className="px-3 py-1.5 text-[12px] font-semibold text-blue-600 bg-blue-50 border border-blue-100 rounded-lg hover:bg-blue-100 transition-colors"
                            >
                                Düzenle
                            </button>
                        ) : (
                            <button
                                onClick={() => setIsEditing(false)}
                                className="px-3 py-1.5 text-[12px] font-semibold text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-lg hover:bg-zinc-100 transition-colors"
                            >
                                İptal
                            </button>
                        )}
                        <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Success toast */}
                {successMsg && (
                    <div className="mx-5 mt-3 p-2.5 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center gap-2 animate-in fade-in duration-200">
                        <CheckCircle2 size={14} className="text-emerald-600" />
                        <span className="text-[12px] font-medium text-emerald-700">{successMsg}</span>
                    </div>
                )}

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">

                    {/* Title */}
                    {isEditing ? (
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            className="w-full text-xl font-semibold text-zinc-900 px-3 py-2 rounded-xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 transition-all"
                            autoFocus
                        />
                    ) : (
                        <h2 className="text-xl font-semibold text-zinc-900">{title}</h2>
                    )}

                    {/* Meta info */}
                    <div className="flex flex-wrap gap-3">
                        <div className="flex items-center gap-1.5 text-[12px] text-zinc-500 bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 rounded-lg">
                            <Zap size={12} className="text-amber-400" /> <strong className="text-zinc-700">{points}</strong> puan
                        </div>
                        {task.assignee_avatar && (
                            <div className="flex items-center gap-1.5 text-[12px] text-zinc-500 bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 rounded-lg">
                                <img src={task.assignee_avatar} className="w-4 h-4 rounded-full" alt="" />
                                Atanan kişi
                            </div>
                        )}
                        {task.comments_count > 0 && (
                            <div className="flex items-center gap-1.5 text-[12px] text-zinc-500 bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 rounded-lg">
                                <MessageSquare size={12} /> {task.comments_count} yorum
                            </div>
                        )}
                        {task.attachments_count > 0 && (
                            <div className="flex items-center gap-1.5 text-[12px] text-zinc-500 bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 rounded-lg">
                                <Paperclip size={12} /> {task.attachments_count} ek
                            </div>
                        )}
                        <div className="flex items-center gap-1.5 text-[12px] text-zinc-400 bg-zinc-50 border border-zinc-200/80 px-2.5 py-1.5 rounded-lg">
                            <Clock size={12} /> {new Date(task.created_at).toLocaleDateString('tr-TR')}
                        </div>
                    </div>

                    {/* AI Insights */}
                    {task.ai_suggestion && (
                        <div className="p-3.5 bg-blue-50/50 border border-blue-100/50 rounded-xl flex items-start gap-2.5">
                            <BrainCircuit size={16} className="text-blue-500 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wider mb-1">YZ Önerisi</p>
                                <p className="text-[12px] text-blue-800 leading-relaxed">{task.ai_suggestion}</p>
                            </div>
                        </div>
                    )}
                    {task.ai_warning && (
                        <div className="p-3.5 bg-red-50/50 border border-red-100/50 rounded-xl flex items-start gap-2.5">
                            <AlertTriangle size={16} className="text-red-500 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-[11px] font-bold text-red-600 uppercase tracking-wider mb-1">YZ Uyarısı</p>
                                <p className="text-[12px] text-red-800 leading-relaxed">{task.ai_warning}</p>
                            </div>
                        </div>
                    )}

                    {/* Progress */}
                    <div>
                        <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                            <Clock size={12} /> İlerleme — {isEditing ? progress : (task.progress ?? 0)}%
                        </label>
                        {isEditing ? (
                            <input
                                type="range"
                                min={0}
                                max={100}
                                value={progress}
                                onChange={e => setProgress(Number(e.target.value))}
                                className="w-full h-2 bg-zinc-200 rounded-full appearance-none cursor-pointer accent-zinc-900"
                            />
                        ) : (
                            <div className="h-2.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                                <div className="h-full bg-zinc-900 rounded-full transition-all" style={{ width: `${task.progress ?? 0}%` }}></div>
                            </div>
                        )}
                    </div>

                    {/* Move to column */}
                    {!isEditing && (
                        <div>
                            <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-2 block">
                                <ArrowRight size={12} className="inline mr-1" /> Kolona Taşı
                            </label>
                            <div className="flex gap-2 flex-wrap">
                                {columns.map(col => (
                                    <button
                                        key={col.id}
                                        onClick={() => col.id !== columnId && handleMove(col.id)}
                                        className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold border transition-all ${col.id === columnId
                                                ? 'bg-zinc-900 text-white border-zinc-900'
                                                : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300'
                                            }`}
                                    >
                                        {col.title}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Edit-mode fields */}
                    {isEditing && (
                        <>
                            {/* Column select */}
                            <div>
                                <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5 block">Kolon</label>
                                <select
                                    value={columnId}
                                    onChange={e => setColumnId(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 text-[13px] text-zinc-900 bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                                >
                                    {columns.map(col => (
                                        <option key={col.id} value={col.id}>{col.title}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Priority & Points */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5 block">Öncelik</label>
                                    <div className="flex gap-2">
                                        {PRIORITY_OPTIONS.map(opt => (
                                            <button
                                                key={opt.value}
                                                onClick={() => setPriority(opt.value)}
                                                className={`flex-1 py-2 rounded-xl text-[11px] font-semibold border transition-all ${priority === opt.value
                                                        ? `${opt.color} ring-2 ring-offset-1 ring-zinc-900/10`
                                                        : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:bg-zinc-100'
                                                    }`}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5 block">Puan</label>
                                    <input
                                        type="number"
                                        value={points}
                                        onChange={e => setPoints(Math.max(0, Number(e.target.value)))}
                                        min={0}
                                        className="w-full px-3 py-2 rounded-xl border border-zinc-200 text-[13px] text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                                    />
                                </div>
                            </div>

                            {/* Tags */}
                            <div>
                                <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                                    <Tag size={12} /> Etiketler
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {TAG_PRESETS.map(tag => (
                                        <button
                                            key={tag}
                                            onClick={() => toggleTag(tag)}
                                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all ${selectedTags.includes(tag)
                                                    ? 'bg-zinc-900 text-white border-zinc-900'
                                                    : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                                                }`}
                                        >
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
                            <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                                <Tag size={12} /> Etiketler
                            </label>
                            <div className="flex gap-1.5 flex-wrap">
                                {selectedTags.map(tag => (
                                    <span key={tag} className="text-[10px] font-semibold uppercase tracking-wider bg-zinc-100 text-zinc-600 px-2 py-1 rounded-lg border border-zinc-200/50">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                </div>

                {/* Footer */}
                <div className="flex items-center justify-between p-5 border-t border-zinc-100 shrink-0">
                    <button
                        onClick={handleDelete}
                        disabled={deleting}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-semibold transition-all ${confirmDelete
                                ? 'bg-red-600 text-white hover:bg-red-700'
                                : 'text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100'
                            }`}
                    >
                        {deleting ? (
                            <Loader2 size={14} className="animate-spin" />
                        ) : (
                            <Trash2 size={14} />
                        )}
                        {confirmDelete ? 'Silmeyi Onayla' : 'Sil'}
                    </button>

                    <div className="flex gap-3">
                        {isEditing && (
                            <button
                                onClick={handleSave}
                                disabled={saving || !title.trim()}
                                className="flex items-center gap-2 px-5 py-2.5 bg-zinc-900 text-white rounded-xl text-[13px] font-medium hover:bg-zinc-800 transition-all shadow-sm disabled:opacity-50"
                            >
                                {saving ? (
                                    <Loader2 size={14} className="animate-spin" />
                                ) : (
                                    <Save size={14} />
                                )}
                                Kaydet
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
