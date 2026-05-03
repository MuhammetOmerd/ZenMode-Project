'use client'

import React, { useState } from 'react';
import { X, Zap, Tag, AlertTriangle, Layers, FileText, Sparkles } from 'lucide-react';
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
    { value: 'low', label: 'Düşük', active: 'bg-blue-100 text-blue-700 border-blue-300', inactive: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50' },
    { value: 'medium', label: 'Orta', active: 'bg-amber-100 text-amber-700 border-amber-300', inactive: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50' },
    { value: 'high', label: 'Yüksek', active: 'bg-red-100 text-red-700 border-red-300', inactive: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50' },
];

const TAG_PRESETS = ['Frontend', 'Backend', 'Tasarım', 'Güvenlik', 'Veritabanı', 'DevOps', 'Test', 'Performans', 'Finans', 'Altyapı'];

interface TaskTemplate {
    label: string;
    emoji: string;
    title: string;
    description: string;
    priority: string;
    points: number;
    tags: string[];
}

const TASK_TEMPLATES: TaskTemplate[] = [
    {
        label: 'Bug Düzeltme', emoji: '🐛',
        title: '[BUG] ',
        description: '## Hata Açıklaması\n\n## Beklenen Davranış\n\n## Gerçekleşen Davranış\n\n## Adımlar',
        priority: 'high', points: 3, tags: ['Bug'],
    },
    {
        label: 'Yeni Özellik', emoji: '✨',
        title: '[FEATURE] ',
        description: '## Gereksinimler\n\n## Tasarım Notları\n\n## Kabul Kriterleri',
        priority: 'medium', points: 5, tags: ['Frontend'],
    },
    {
        label: 'Refactoring', emoji: '🔧',
        title: '[REFACTOR] ',
        description: '## Mevcut Durum\n\n## Hedef Durum\n\n## Etkilenecek Alanlar',
        priority: 'low', points: 3, tags: ['Backend'],
    },
    {
        label: 'Acil Görev', emoji: '🚨',
        title: '[URGENT] ',
        description: '## Açıklama\n\n## Etki Alanı\n\n## Çözüm Planı',
        priority: 'urgent', points: 8, tags: ['Güvenlik'],
    },
    {
        label: 'Araştırma', emoji: '🔍',
        title: '[RESEARCH] ',
        description: '## Araştırma Sorusu\n\n## Kapsam\n\n## Çıktılar',
        priority: 'low', points: 2, tags: [],
    },
    {
        label: 'Test Yazma', emoji: '🧪',
        title: '[TEST] ',
        description: '## Test Edilecek Alan\n\n## Test Senaryoları',
        priority: 'medium', points: 3, tags: ['Test'],
    },
];

export default function NewTaskModal({ isOpen, onClose, onTaskCreated, columns, defaultColumnId }: NewTaskModalProps) {
    const { activeWorkspace } = useWorkspaceStore();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [columnId, setColumnId] = useState(defaultColumnId || (columns[0]?.id || ''));
    const [priority, setPriority] = useState('medium');
    const [points, setPoints] = useState(0);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [customTag, setCustomTag] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [showTemplates, setShowTemplates] = useState(false);

    const applyTemplate = (tpl: TaskTemplate) => {
        setTitle(tpl.title);
        setDescription(tpl.description);
        setPriority(tpl.priority);
        setPoints(tpl.points);
        setSelectedTags(tpl.tags);
        setShowTemplates(false);
    };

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
                description: description.trim() || undefined,
                column_id: columnId || undefined,
                priority,
                points,
                tags: selectedTags,
            }, teamId);
            const normalizedTask: Task = {
                ...newTask,
                column_id: newTask.column_id ?? (columnId || columns[0]?.id || ''),
            };
            onTaskCreated(normalizedTask);
            setTitle('');
            setDescription('');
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
        if (e.key === 'Escape') onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onKeyDown={handleKeyDown}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fadeIn" onClick={onClose} />
            <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg mx-4 max-h-[90vh] flex flex-col animate-scaleIn">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <h2 className="text-[15px] font-semibold text-slate-900">Yeni Görev Oluştur</h2>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setShowTemplates(!showTemplates)}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-violet-600 bg-violet-50 border border-violet-200 hover:bg-violet-100 transition-colors">
                            <Sparkles size={11} /> Şablon
                        </button>
                        <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                    {/* Template picker */}
                    {showTemplates && (
                        <div className="p-3 bg-violet-50 border border-violet-200 rounded-xl animate-slideDown">
                            <p className="text-[11px] font-semibold text-violet-600 uppercase tracking-wider mb-2">Şablon Seç</p>
                            <div className="grid grid-cols-3 gap-1.5">
                                {TASK_TEMPLATES.map(tpl => (
                                    <button
                                        key={tpl.label}
                                        onClick={() => applyTemplate(tpl)}
                                        className="flex flex-col items-center gap-1 p-2 bg-white border border-violet-200 rounded-xl text-[11px] font-medium text-slate-700 hover:border-violet-400 hover:bg-violet-50 transition-all duration-200 text-center">
                                        <span className="text-lg">{tpl.emoji}</span>
                                        {tpl.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Title */}
                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Görev Başlığı *</label>
                        <input
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); } }}
                            placeholder="Örn. Kullanıcı giriş sayfası tasarımı"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                            autoFocus
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <FileText size={11} /> Açıklama
                        </label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Görev hakkında detaylı açıklama ekleyin..."
                            rows={3}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all resize-none"
                        />
                    </div>

                    {/* Column + Points */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Layers size={11} /> Kolon
                            </label>
                            <select
                                value={columnId}
                                onChange={e => setColumnId(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                            >
                                {columns.map(col => (
                                    <option key={col.id} value={col.id}>{col.title}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                <Zap size={11} /> Puan
                            </label>
                            <input
                                type="number"
                                value={points}
                                onChange={e => setPoints(Math.max(0, Number(e.target.value)))}
                                min={0}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                            />
                        </div>
                    </div>

                    {/* Priority */}
                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <AlertTriangle size={11} /> Öncelik
                        </label>
                        <div className="flex gap-2">
                            {PRIORITY_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setPriority(opt.value)}
                                    className={`flex-1 py-2 rounded-xl text-[12px] font-semibold border transition-all duration-200 ${priority === opt.value ? opt.active : opt.inactive}`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                            <Tag size={11} /> Etiketler
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                            {TAG_PRESETS.map(tag => (
                                <button
                                    key={tag}
                                    onClick={() => toggleTag(tag)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all duration-200 ${
                                        selectedTags.includes(tag)
                                            ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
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
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[12px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                            />
                            <button
                                onClick={addCustomTag}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[12px] font-medium hover:bg-slate-200 transition-colors border border-slate-200"
                            >
                                Ekle
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
                            <AlertTriangle size={14} className="text-red-500 shrink-0" />
                            <span className="text-[12px] text-red-600">{error}</span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100">
                    <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-100 transition-colors">
                        İptal
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={submitting || !title.trim()}
                        className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-[13px] font-medium hover:bg-violet-500 transition-all duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {submitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                        Oluştur
                    </button>
                </div>
            </div>
        </div>
    );
}
