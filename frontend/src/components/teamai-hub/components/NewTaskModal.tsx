import React, { useState } from 'react';
import { X, Zap, Tag, User, AlertTriangle, Layers } from 'lucide-react';
import { tasksApi, type Task, type Column } from '../lib/api';

interface NewTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    onTaskCreated: (task: Task) => void;
    columns: Column[];
    /** Pre-selected column when opened from a specific column's "Görev Ekle" button */
    defaultColumnId?: string;
}

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Düşük', color: 'bg-blue-100 text-blue-700 border-blue-200' },
    { value: 'medium', label: 'Orta', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    { value: 'high', label: 'Yüksek', color: 'bg-red-100 text-red-700 border-red-200' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

export default function NewTaskModal({ isOpen, onClose, onTaskCreated, columns, defaultColumnId }: NewTaskModalProps) {
    const [title, setTitle] = useState('');
    const [columnId, setColumnId] = useState(defaultColumnId || 'todo');
    const [priority, setPriority] = useState('medium');
    const [points, setPoints] = useState(0);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [customTag, setCustomTag] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const toggleTag = (tag: string) => {
        setSelectedTags(prev =>
            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
        );
    };

    const addCustomTag = () => {
        const tag = customTag.trim();
        if (tag && !selectedTags.includes(tag)) {
            setSelectedTags(prev => [...prev, tag]);
            setCustomTag('');
        }
    };

    const handleSubmit = async () => {
        if (!title.trim()) {
            setError('Görev başlığı zorunludur.');
            return;
        }

        setError('');
        setSubmitting(true);

        try {
            const newTask = await tasksApi.create({
                title: title.trim(),
                column_id: columnId,
                priority,
                points,
                tags: selectedTags,
            });
            onTaskCreated(newTask);
            // Reset form
            setTitle('');
            setColumnId(defaultColumnId || 'todo');
            setPriority('medium');
            setPoints(0);
            setSelectedTags([]);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Görev oluşturulurken hata oluştu.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
        if (e.key === 'Escape') {
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onKeyDown={handleKeyDown}>
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative bg-white rounded-2xl shadow-2xl border border-zinc-200/80 w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-zinc-100">
                    <h2 className="text-lg font-semibold text-zinc-900">Yeni Görev Oluştur</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 space-y-5">
                    {/* Title */}
                    <div>
                        <label className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 block">
                            Görev Başlığı *
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="Örn. Kullanıcı giriş sayfası tasarımı"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition-all"
                            autoFocus
                        />
                    </div>

                    {/* Column & Priority row */}
                    <div className="grid grid-cols-2 gap-4">
                        {/* Column */}
                        <div>
                            <label className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Layers size={12} /> Kolon
                            </label>
                            <select
                                value={columnId}
                                onChange={e => setColumnId(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 text-[13px] text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition-all bg-white"
                            >
                                {columns.map(col => (
                                    <option key={col.id} value={col.id}>{col.title}</option>
                                ))}
                            </select>
                        </div>

                        {/* Points */}
                        <div>
                            <label className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Zap size={12} /> Puan
                            </label>
                            <input
                                type="number"
                                value={points}
                                onChange={e => setPoints(Math.max(0, Number(e.target.value)))}
                                min={0}
                                className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 text-[13px] text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-400 transition-all"
                            />
                        </div>
                    </div>

                    {/* Priority */}
                    <div>
                        <label className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <AlertTriangle size={12} /> Öncelik
                        </label>
                        <div className="flex gap-2">
                            {PRIORITY_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setPriority(opt.value)}
                                    className={`flex-1 py-2 rounded-xl text-[12px] font-semibold border transition-all ${priority === opt.value
                                            ? `${opt.color} ring-2 ring-offset-1 ring-zinc-900/10`
                                            : 'bg-zinc-50 text-zinc-500 border-zinc-200 hover:bg-zinc-100'
                                        }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="text-[12px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <Tag size={12} /> Etiketler
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                            {TAG_PRESETS.map(tag => (
                                <button
                                    key={tag}
                                    onClick={() => toggleTag(tag)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${selectedTags.includes(tag)
                                            ? 'bg-zinc-900 text-white border-zinc-900'
                                            : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                                        }`}
                                >
                                    {tag}
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={customTag}
                                onChange={e => setCustomTag(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), e.stopPropagation(), addCustomTag())}
                                placeholder="Özel etiket ekle..."
                                className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 text-[12px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 transition-all"
                            />
                            <button
                                onClick={addCustomTag}
                                className="px-3 py-1.5 rounded-lg bg-zinc-100 text-zinc-600 text-[12px] font-medium hover:bg-zinc-200 transition-colors border border-zinc-200"
                            >
                                Ekle
                            </button>
                        </div>
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="p-2.5 bg-red-50 border border-red-100 rounded-xl flex items-center gap-2">
                            <AlertTriangle size={14} className="text-red-500 shrink-0" />
                            <span className="text-[12px] text-red-700">{error}</span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-zinc-100">
                    <button
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 transition-colors"
                    >
                        İptal
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={submitting || !title.trim()}
                        className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white text-[13px] font-medium hover:bg-zinc-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {submitting ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : null}
                        Oluştur
                    </button>
                </div>
            </div>
        </div>
    );
}
