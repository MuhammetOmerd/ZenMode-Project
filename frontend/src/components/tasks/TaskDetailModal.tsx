'use client'

import React, { useState, useEffect, useRef } from 'react';
import NextImage from 'next/image';
import {
    X, Trash2, Save, ArrowRight, Zap, Clock, AlertTriangle, Tag,
    MessageSquare, Paperclip, BrainCircuit, Loader2, CheckCircle2,
    FileText, Send, Download, File as FileIcon, Image as ImageIcon, Film, Music,
} from 'lucide-react';
import { tasksApi, type Task, type Column } from '@/lib/tasks-api';
import { commentsApi, attachmentsApi } from '@/lib/api';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useAuthStore } from '@/stores/auth-store';

interface Comment {
    id: string;
    user_id: string;
    user_name: string;
    user_email: string | null;
    content: string;
    created_at: string;
    updated_at: string;
}

interface Attachment {
    id: string;
    user_name: string;
    filename: string;
    file_size: number | null;
    content_type: string | null;
    download_url: string;
    created_at: string;
}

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

function formatBytes(bytes: number | null) {
    if (!bytes) return '–';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function timeAgo(iso: string) {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Az önce';
    if (mins < 60) return `${mins}dk önce`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}sa önce`;
    return `${Math.floor(hrs / 24)}g önce`;
}

function fileIcon(contentType: string | null) {
    if (!contentType) return <FileIcon size={14} />;
    if (contentType.startsWith('image/')) return <ImageIcon size={14} />;
    if (contentType.startsWith('video/')) return <Film size={14} />;
    if (contentType.startsWith('audio/')) return <Music size={14} />;
    return <FileIcon size={14} />;
}

type ActiveTab = 'details' | 'comments' | 'attachments';

export default function TaskDetailModal({ task, isOpen, onClose, onUpdated, columns }: TaskDetailModalProps) {
    const { activeWorkspace } = useWorkspaceStore();
    const { user } = useAuthStore();
    const [activeTab, setActiveTab] = useState<ActiveTab>('details');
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

    // Comments state
    const [comments, setComments] = useState<Comment[]>([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [sendingComment, setSendingComment] = useState(false);
    const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
    const [editingContent, setEditingContent] = useState('');

    // Attachments state
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [attachmentsLoading, setAttachmentsLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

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
            setActiveTab('details');
            setComments([]);
            setAttachments([]);
        }
    }, [task]);

    useEffect(() => {
        if (!task || !isOpen) return;
        if (activeTab === 'comments') loadComments();
        if (activeTab === 'attachments') loadAttachments();
    }, [activeTab, task?.id, isOpen]);

    if (!isOpen || !task) return null;

    const loadComments = async () => {
        setCommentsLoading(true);
        try {
            const data = await commentsApi.list(task.id);
            setComments(Array.isArray(data) ? data : []);
        } catch { setComments([]); }
        finally { setCommentsLoading(false); }
    };

    const loadAttachments = async () => {
        setAttachmentsLoading(true);
        try {
            const data = await attachmentsApi.list(task.id);
            setAttachments(Array.isArray(data) ? data : []);
        } catch { setAttachments([]); }
        finally { setAttachmentsLoading(false); }
    };

    const handleSendComment = async () => {
        if (!newComment.trim()) return;
        setSendingComment(true);
        try {
            const created = await commentsApi.create(task.id, newComment.trim());
            setComments(prev => [...prev, created]);
            setNewComment('');
        } catch { }
        finally { setSendingComment(false); }
    };

    const handleDeleteComment = async (commentId: string) => {
        await commentsApi.delete(task.id, commentId);
        setComments(prev => prev.filter(c => c.id !== commentId));
    };

    const handleUpdateComment = async (commentId: string) => {
        if (!editingContent.trim()) return;
        const updated = await commentsApi.update(task.id, commentId, editingContent.trim());
        setComments(prev => prev.map(c => c.id === commentId ? updated : c));
        setEditingCommentId(null);
        setEditingContent('');
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const created = await attachmentsApi.upload(task.id, file);
            setAttachments(prev => [created, ...prev]);
        } catch { }
        finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
    };

    const handleDeleteAttachment = async (attachmentId: string) => {
        await attachmentsApi.delete(task.id, attachmentId);
        setAttachments(prev => prev.filter(a => a.id !== attachmentId));
    };

    const toggleTag = (tag: string) => {
        setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
    };

    const handleSave = async () => {
        setSaving(true);
        const teamId = activeWorkspace?.id || '';
        try {
            await tasksApi.update(task.id, { title, description: description.trim() || undefined, column_id: columnId, priority, points, progress, tags: selectedTags }, teamId);
            setSuccessMsg('Görev güncellendi!');
            setIsEditing(false);
            onUpdated();
            requestAnimationFrame(() => { setTimeout(() => setSuccessMsg(''), 1500); });
        } catch (err: any) { alert(err.message || 'Güncelleme başarısız'); }
        finally { setSaving(false); }
    };

    const handleMove = async (newColumnId: string) => {
        const teamId = activeWorkspace?.id || '';
        try {
            await tasksApi.move(task.id, newColumnId, teamId);
            setColumnId(newColumnId);
            setSuccessMsg('Görev taşındı!');
            onUpdated();
            requestAnimationFrame(() => { setTimeout(() => setSuccessMsg(''), 1500); });
        } catch (err: any) { alert(err.message || 'Taşıma başarısız'); }
    };

    const handleDelete = async () => {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        setDeleting(true);
        const teamId = activeWorkspace?.id || '';
        try {
            await tasksApi.delete(task.id, teamId);
            onUpdated();
            onClose();
        } catch (err: any) { alert(err.message || 'Silme başarısız'); }
        finally { setDeleting(false); }
    };

    const currentColumn = columns.find(c => c.id === columnId);
    const priorityBadge =
        priority === 'high' ? 'bg-red-100 text-red-700 border-red-200' :
        priority === 'medium' ? 'bg-amber-100 text-amber-700 border-amber-200' :
        'bg-blue-100 text-blue-700 border-blue-200';

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') { if (isEditing) setIsEditing(false); else onClose(); }
    };

    const tabs: { key: ActiveTab; label: string; icon: React.ReactNode }[] = [
        { key: 'details', label: 'Detaylar', icon: <FileText size={13} /> },
        { key: 'comments', label: `Yorumlar${comments.length ? ` (${comments.length})` : ''}`, icon: <MessageSquare size={13} /> },
        { key: 'attachments', label: `Ekler${attachments.length ? ` (${attachments.length})` : ''}`, icon: <Paperclip size={13} /> },
    ];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onKeyDown={handleKeyDown}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fadeIn" onClick={onClose} />

            <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl mx-4 max-h-[90vh] flex flex-col animate-scaleIn">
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
                        {activeTab === 'details' && !isEditing && (
                            <button onClick={() => setIsEditing(true)} className="px-3 py-1.5 text-[12px] font-semibold text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">
                                Düzenle
                            </button>
                        )}
                        {isEditing && (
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

                {/* Tabs */}
                <div className="flex gap-0 px-6 pt-3 border-b border-slate-100">
                    {tabs.map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold border-b-2 transition-colors mr-1 ${
                                activeTab === tab.key
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            {tab.icon} {tab.label}
                        </button>
                    ))}
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5">

                    {/* ─── Details tab ─── */}
                    {activeTab === 'details' && (
                        <div className="space-y-5">
                            {isEditing ? (
                                <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                                    className="w-full text-xl font-semibold text-slate-900 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-all"
                                    autoFocus />
                            ) : (
                                <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
                            )}

                            <div>
                                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                                    <FileText size={11} /> Açıklama
                                </label>
                                {isEditing ? (
                                    <textarea value={description} onChange={e => setDescription(e.target.value)}
                                        placeholder="Görev hakkında detaylı açıklama ekleyin..." rows={4}
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-all resize-none" />
                                ) : description ? (
                                    <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5">{description}</p>
                                ) : (
                                    <p className="text-[12px] text-slate-400 italic px-1">Henüz açıklama eklenmemiş.</p>
                                )}
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <div className="flex items-center gap-1.5 text-[12px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                    <Zap size={12} className="text-amber-500" /> <strong className="text-slate-900">{points}</strong> puan
                                </div>
                                {task.assignee_avatar && (
                                    <div className="flex items-center gap-1.5 text-[12px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                        <NextImage src={task.assignee_avatar} alt="" width={16} height={16} className="w-4 h-4 rounded-full" unoptimized /> Atanan kişi
                                    </div>
                                )}
                                <div className="flex items-center gap-1.5 text-[12px] text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg">
                                    <Clock size={12} /> {new Date(task.created_at).toLocaleDateString('tr-TR')}
                                </div>
                            </div>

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

                            <div>
                                <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                                    <Clock size={11} /> İlerleme — {isEditing ? progress : (task.progress ?? 0)}%
                                </label>
                                {isEditing ? (
                                    <input type="range" min={0} max={100} value={progress} onChange={e => setProgress(Number(e.target.value))}
                                        className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-500" />
                                ) : (
                                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                        <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${task.progress ?? 0}%` }}></div>
                                    </div>
                                )}
                            </div>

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
                                                        ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                                                }`}>
                                                {col.title}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {isEditing && (
                                <>
                                    <div>
                                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5 block">Kolon</label>
                                        <select value={columnId} onChange={e => setColumnId(e.target.value)}
                                            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400">
                                            {columns.map(col => <option key={col.id} value={col.id}>{col.title}</option>)}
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
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400" />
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
                                                            ? 'bg-violet-600 text-white border-violet-600'
                                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                    }`}>
                                                    {tag}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}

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
                    )}

                    {/* ─── Comments tab ─── */}
                    {activeTab === 'comments' && (
                        <div className="space-y-4">
                            {commentsLoading ? (
                                <div className="flex items-center gap-2 text-slate-400 text-sm py-4">
                                    <Loader2 size={14} className="animate-spin" /> Yorumlar yükleniyor...
                                </div>
                            ) : comments.length === 0 ? (
                                <div className="text-center py-10">
                                    <MessageSquare size={28} className="text-slate-300 mx-auto mb-2" />
                                    <p className="text-sm text-slate-400">Henüz yorum yok. İlk yorumu siz yazın!</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {comments.map(comment => (
                                        <div key={comment.id} className="flex gap-3">
                                            <div className="w-7 h-7 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 text-[10px] font-bold shrink-0">
                                                {comment.user_name?.charAt(0)?.toUpperCase() || '?'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-[12px] font-semibold text-slate-700">{comment.user_name}</span>
                                                    <span className="text-[10px] text-slate-400">{timeAgo(comment.created_at)}</span>
                                                </div>
                                                {editingCommentId === comment.id ? (
                                                    <div className="space-y-2">
                                                        <textarea
                                                            value={editingContent}
                                                            onChange={e => setEditingContent(e.target.value)}
                                                            rows={3}
                                                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-none"
                                                        />
                                                        <div className="flex gap-2">
                                                            <button onClick={() => handleUpdateComment(comment.id)}
                                                                className="px-3 py-1.5 bg-violet-600 text-white rounded-lg text-[11px] font-semibold hover:bg-violet-500">
                                                                Kaydet
                                                            </button>
                                                            <button onClick={() => setEditingCommentId(null)}
                                                                className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-semibold hover:bg-slate-200">
                                                                İptal
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="group relative">
                                                        <p className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                                                            {comment.content}
                                                        </p>
                                                        {comment.user_id === user?.id && (
                                                            <div className="absolute top-2 right-2 hidden group-hover:flex gap-1">
                                                                <button
                                                                    onClick={() => { setEditingCommentId(comment.id); setEditingContent(comment.content); }}
                                                                    className="text-[10px] px-2 py-0.5 bg-white border border-slate-200 text-slate-500 rounded hover:text-blue-600 hover:border-blue-300">
                                                                    Düzenle
                                                                </button>
                                                                <button onClick={() => handleDeleteComment(comment.id)}
                                                                    className="text-[10px] px-2 py-0.5 bg-white border border-slate-200 text-slate-500 rounded hover:text-red-600 hover:border-red-300">
                                                                    Sil
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* New comment */}
                            <div className="flex gap-2 pt-2 border-t border-slate-100">
                                <div className="w-7 h-7 rounded-full bg-violet-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                                    {user?.full_name?.charAt(0)?.toUpperCase() || '?'}
                                </div>
                                <div className="flex-1 flex gap-2">
                                    <textarea
                                        value={newComment}
                                        onChange={e => setNewComment(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSendComment(); }}
                                        placeholder="Yorum yazın... (Ctrl+Enter ile gönder)"
                                        rows={2}
                                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 resize-none"
                                    />
                                    <button onClick={handleSendComment} disabled={sendingComment || !newComment.trim()}
                                        className="self-end px-3 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-500 disabled:opacity-50 transition-colors">
                                        {sendingComment ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ─── Attachments tab ─── */}
                    {activeTab === 'attachments' && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <p className="text-[12px] text-slate-500">{attachments.length} dosya yüklendi (max 10 MB)</p>
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={uploading}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-violet-600 text-white rounded-xl text-[12px] font-semibold hover:bg-violet-500 disabled:opacity-60 transition-colors">
                                    {uploading ? <Loader2 size={13} className="animate-spin" /> : <Paperclip size={13} />}
                                    Dosya Yükle
                                </button>
                                <input ref={fileInputRef} type="file" onChange={handleFileUpload} className="hidden" />
                            </div>

                            {attachmentsLoading ? (
                                <div className="flex items-center gap-2 text-slate-400 text-sm py-4">
                                    <Loader2 size={14} className="animate-spin" /> Ekler yükleniyor...
                                </div>
                            ) : attachments.length === 0 ? (
                                <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl">
                                    <Paperclip size={28} className="text-slate-300 mx-auto mb-2" />
                                    <p className="text-sm text-slate-400">Henüz dosya eklenmemiş</p>
                                    <button onClick={() => fileInputRef.current?.click()}
                                        className="mt-3 px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-[12px] font-medium hover:bg-slate-200">
                                        Dosya Seç
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {attachments.map(att => (
                                        <div key={att.id} className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl group">
                                            <div className="w-8 h-8 bg-blue-100 border border-blue-200 rounded-lg flex items-center justify-center text-blue-600 shrink-0">
                                                {fileIcon(att.content_type)}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[13px] font-medium text-slate-700 truncate">{att.filename}</p>
                                                <p className="text-[10px] text-slate-400">{formatBytes(att.file_size)} · {att.user_name} · {timeAgo(att.created_at)}</p>
                                            </div>
                                            <div className="flex gap-1 shrink-0">
                                                <a href={att.download_url} download={att.filename}
                                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                                                    <Download size={13} />
                                                </a>
                                                <button onClick={() => handleDeleteAttachment(att.id)}
                                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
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
                                className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-xl text-[13px] font-medium hover:bg-violet-500 transition-all shadow-sm disabled:opacity-50">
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
