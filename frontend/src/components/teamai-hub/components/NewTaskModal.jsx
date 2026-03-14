'use client'
import React, { useState } from 'react';
import { X, Zap, Tag, User, AlertTriangle, Layers } from 'lucide-react';
import { tasksApi } from '../lib/api';

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Düşük', color: 'bg-blue-100 text-blue-400 border-blue-500/30' },
    { value: 'medium', label: 'Orta', color: 'bg-amber-100 text-amber-400 border-amber-500/30' },
    { value: 'high', label: 'Yüksek', color: 'bg-red-100 text-red-400 border-red-500/30' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

export default function NewTaskModal({ isOpen, onClose, onTaskCreated, columns, defaultColumnId }) {
    const [title, setTitle] = useState('');
    const [columnId, setColumnId] = useState(defaultColumnId || 'todo');
    const [priority, setPriority] = useState('medium');
    const [points, setPoints] = useState(0);
    const [selectedTags, setSelectedTags] = useState([]);
    const [customTag, setCustomTag] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const toggleTag = (tag) => {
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
        } catch (err) {
            setError(err.message || 'Görev oluşturulurken hata oluştu.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleKeyDown = (e) => {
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
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative bg-[#0d1321] rounded-2xl shadow-2xl border border-slate-700/50 w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b border-slate-700/50">
                    <h2 className="text-lg font-semibold text-slate-50">Yeni Görev Oluştur</h2>
                    <button
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-50 hover:bg-slate-800 transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 space-y-5">
                    {/* Title */}
                    <div>
                        <label className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
                            Görev Başlığı *
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="Örn. Kullanıcı giriş sayfası tasarımı"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 text-[14px] text-slate-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-600 transition-all"
                            autoFocus
                        />
                    </div>

                    {/* Column & Priority row */}
                    <div className="grid grid-cols-2 gap-4">
                        {/* Column */}
                        <div>
                            <label className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Layers size={12} /> Kolon
                            </label>
                            <select
                                value={columnId}
                                onChange={e => setColumnId(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-700 text-[13px] text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-600 transition-all bg-[#111827]"
                            >
                                {columns.map(col => (
                                    <option key={col.id} value={col.id}>{col.title}</option>
                                ))}
                            </select>
                        </div>

                        {/* Points */}
                        <div>
                            <label className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Zap size={12} /> Puan
                            </label>
                            <input
                                type="number"
                                value={points}
                                onChange={e => setPoints(Math.max(0, Number(e.target.value)))}
                                min={0}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-700 text-[13px] text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-600 transition-all"
                            />
                        </div>
                    </div>

                    {/* Priority */}
                    <div>
                        <label className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <AlertTriangle size={12} /> Öncelik
                        </label>
                        <div className="flex gap-2">
                            {PRIORITY_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setPriority(opt.value)}
                                    className={`flex-1 py-2 rounded-xl text-[12px] font-semibold border transition-all ${priority === opt.value
                                            ? `${opt.color} ring-2 ring-offset-1 ring-zinc-900/10`
                                            : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-800'
                                        }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="text-[12px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <Tag size={12} /> Etiketler
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                            {TAG_PRESETS.map(tag => (
                                <button
                                    key={tag}
                                    onClick={() => toggleTag(tag)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${selectedTags.includes(tag)
                                            ? 'bg-blue-600 text-white border-slate-600'
                                            : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-800'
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
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-700 text-[12px] text-slate-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition-all"
                            />
                            <button
                                onClick={addCustomTag}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-[12px] font-medium hover:bg-slate-700 transition-colors border border-slate-700"
                            >
                                Ekle
                            </button>
                        </div>
                    </div>

                    {/* Error */}
                    {error && (
                        <div className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2">
                            <AlertTriangle size={14} className="text-red-500 shrink-0" />
                            <span className="text-[12px] text-red-400">{error}</span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-5 border-t border-slate-700/50">
                    <button
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl text-[13px] font-medium text-slate-400 hover:bg-slate-800 transition-colors"
                    >
                        İptal
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={submitting || !title.trim()}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-[13px] font-medium hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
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
