'use client'

import React, { useState } from 'react';
import { X, Zap, Tag, AlertTriangle, Layers } from 'lucide-react';
import { tasksApi, type Task, type Column } from '@/lib/tasks-api';
import { useWorkspaceStore } from '@/stores/workspace-store';

interface NewTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    onTaskCreated: (task: Task) => void;
    columns: Column[];
    defaultColumnId?: string;
}

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Düşük', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    { value: 'medium', label: 'Orta', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    { value: 'high', label: 'Yüksek', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

export default function NewTaskModal({ isOpen, onClose, onTaskCreated, columns, defaultColumnId }: NewTaskModalProps) {
    const { activeWorkspace } = useWorkspaceStore();
    const [title, setTitle] = useState('');
    const [columnId, setColumnId] = useState(defaultColumnId || (columns[0]?.id || ''));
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
            const teamId = activeWorkspace?.id || '';
            const newTask = await tasksApi.create({
                title: title.trim(),
                column_id: columnId,
                priority,
                points,
                tags: selectedTags,
            }, teamId);
            onTaskCreated(newTask);
            setTitle('');
            setColumnId(defaultColumnId || (columns[0]?.id || ''));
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
        if (e.key === 'Escape') onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onKeyDown={handleKeyDown}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
            <div className="relative bg-[hsl(222,84%,6%)] rounded-2xl shadow-2xl border border-white/10 w-full max-w-lg mx-4">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-white/10">
                    <h2 className="text-lg font-semibold text-white">Yeni Görev Oluştur</h2>
                    <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors">
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 space-y-5">
                    <div>
                        <label className="text-[12px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 block">Görev Başlığı *</label>
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="Örn. Kullanıcı giriş sayfası tasarımı"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/5 text-[14px] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/30 transition-all"
                            autoFocus
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-[12px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Layers size={12} /> Kolon
                            </label>
                            <select
                                value={columnId}
                                onChange={e => setColumnId(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-white/5 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                            >
                                {columns.map(col => (
                                    <option key={col.id} value={col.id} className="bg-[hsl(222,84%,6%)]">{col.title}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-[12px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Zap size={12} /> Puan
                            </label>
                            <input
                                type="number"
                                value={points}
                                onChange={e => setPoints(Math.max(0, Number(e.target.value)))}
                                min={0}
                                className="w-full px-3 py-2.5 rounded-xl border border-white/10 bg-white/5 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-[12px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <AlertTriangle size={12} /> Öncelik
                        </label>
                        <div className="flex gap-2">
                            {PRIORITY_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setPriority(opt.value)}
                                    className={`flex-1 py-2 rounded-xl text-[12px] font-semibold border transition-all ${
                                        priority === opt.value
                                            ? `${opt.color} ring-2 ring-offset-1 ring-offset-[hsl(222,84%,6%)] ring-blue-500/30`
                                            : 'bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="text-[12px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <Tag size={12} /> Etiketler
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                            {TAG_PRESETS.map(tag => (
                                <button
                                    key={tag}
                                    onClick={() => toggleTag(tag)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                                        selectedTags.includes(tag)
                                            ? 'bg-blue-600 text-white border-blue-500'
                                            : 'bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10'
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
                                className="flex-1 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 text-[12px] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                            />
                            <button
                                onClick={addCustomTag}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-zinc-300 text-[12px] font-medium hover:bg-white/15 transition-colors border border-white/10"
                            >
                                Ekle
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2">
                            <AlertTriangle size={14} className="text-red-400 shrink-0" />
                            <span className="text-[12px] text-red-400">{error}</span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-white/10">
                    <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-[13px] font-medium text-zinc-400 hover:bg-white/10 transition-colors">
                        İptal
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={submitting || !title.trim()}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-[13px] font-medium hover:bg-blue-500 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {submitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                        Oluştur
                    </button>
                </div>
            </div>
        </div>
    );
}
