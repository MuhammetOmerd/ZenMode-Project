'use client'
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Command, LayoutDashboard, Activity, Network, ShieldAlert, FileText, Users, X, ChevronRight, Loader2 } from 'lucide-react';
import { searchApi } from '../lib/api';

const pageIcons = {
    'dashboard': LayoutDashboard,
    'workflow': Network,
    'health-matrix': Activity,
    'risk-dashboard': ShieldAlert,
    'team': Users,
};

export default function SearchModal({ isOpen, onClose, onNavigate }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState({ tasks: [], pages: [], users: [], total: 0 });
    const [loading, setLoading] = useState(false);
    const [selectedIdx, setSelectedIdx] = useState(0);
    const debounceRef = useRef(null);

    // Handle Cmd+K and Escape
    useEffect(() => {
        const down = (e) => {
            if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (isOpen) onClose();
            }
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        document.addEventListener('keydown', down);
        return () => document.removeEventListener('keydown', down);
    }, [isOpen, onClose]);

    // Reset on open
    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setResults({ tasks: [], pages: [], users: [], total: 0 });
            setSelectedIdx(0);
        }
    }, [isOpen]);

    // Debounced search
    const doSearch = useCallback((q) => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (!q.trim()) {
            setResults({ tasks: [], pages: [], users: [], total: 0 });
            setLoading(false);
            return;
        }
        setLoading(true);
        debounceRef.current = setTimeout(async () => {
            try {
                const data = await searchApi.search(q);
                setResults(data);
                setSelectedIdx(0);
            } catch {
                setResults({ tasks: [], pages: [], users: [], total: 0 });
            } finally {
                setLoading(false);
            }
        }, 250);
    }, []);

    const handleChange = (e) => {
        setQuery(e.target.value);
        doSearch(e.target.value);
    };

    // Flatten results for keyboard navigation
    const allItems = [
        ...results.pages.map(p => ({ ...p, _type: 'page' })),
        ...results.tasks.map(t => ({ ...t, _type: 'task' })),
        ...results.users.map(u => ({ ...u, _type: 'user' })),
    ];

    const handleKeyDown = (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIdx(i => Math.min(i + 1, allItems.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIdx(i => Math.max(i - 1, 0));
        } else if (e.key === 'Enter' && allItems[selectedIdx]) {
            handleSelect(allItems[selectedIdx]);
        }
    };

    const handleSelect = (item) => {
        if (item._type === 'page' && onNavigate) {
            onNavigate(item.id);
        }
        onClose();
    };

    const priorityColors = {
        high: 'text-red-400 bg-red-500/10',
        medium: 'text-amber-400 bg-amber-500/10',
        low: 'text-emerald-400 bg-emerald-500/10',
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    key="search-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 sm:px-0"
                >
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="relative bg-[#0d1321] rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-700/40"
                    >
                        <div className="flex items-center px-4 py-3 border-b border-slate-700/50">
                            <Search className="text-slate-500 mr-3" size={20} />
                            <input
                                autoFocus
                                type="text"
                                className="flex-1 bg-transparent outline-none text-slate-50 placeholder:text-slate-500 text-base"
                                placeholder="Görevler, sayfalar veya kişilerde ara..."
                                value={query}
                                onChange={handleChange}
                                onKeyDown={handleKeyDown}
                            />
                            {loading && <Loader2 className="animate-spin text-slate-500 mr-2" size={16} />}
                            <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-slate-800 border border-slate-700 rounded">
                                ESC
                            </kbd>
                        </div>

                        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2">
                            {query.trim() === '' ? (
                                <div className="py-10 text-center">
                                    <Search className="mx-auto h-8 w-8 text-slate-600 mb-3" />
                                    <p className="text-sm text-slate-500">Aramaya başlamak için yazın...</p>
                                </div>
                            ) : allItems.length > 0 ? (
                                <div className="space-y-1">
                                    {/* Pages */}
                                    {results.pages.length > 0 && (
                                        <>
                                            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-3 py-1.5">Sayfalar</div>
                                            {results.pages.map((page, i) => {
                                                const Icon = pageIcons[page.id] || LayoutDashboard;
                                                const flatIdx = i;
                                                return (
                                                    <motion.button
                                                        key={page.id}
                                                        initial={{ opacity: 0, y: 8 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: i * 0.03 }}
                                                        onClick={() => handleSelect({ ...page, _type: 'page' })}
                                                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors group text-left ${selectedIdx === flatIdx ? 'bg-blue-600/20 border border-blue-500/30' : 'hover:bg-slate-800 border border-transparent'}`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="p-1.5 bg-slate-800 text-slate-400 rounded-lg border border-slate-700/40">
                                                                <Icon size={14} />
                                                            </div>
                                                            <div>
                                                                <div className="text-sm font-medium text-slate-50">{page.name}</div>
                                                                <div className="text-[10px] text-slate-500">{page.description}</div>
                                                            </div>
                                                        </div>
                                                        <ChevronRight size={14} className="text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                    </motion.button>
                                                );
                                            })}
                                        </>
                                    )}

                                    {/* Tasks */}
                                    {results.tasks.length > 0 && (
                                        <>
                                            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-3 py-1.5 mt-2">Görevler</div>
                                            {results.tasks.map((task, i) => {
                                                const flatIdx = results.pages.length + i;
                                                const prio = priorityColors[task.priority] || priorityColors.medium;
                                                return (
                                                    <motion.button
                                                        key={task.id}
                                                        initial={{ opacity: 0, y: 8 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: (results.pages.length + i) * 0.03 }}
                                                        onClick={() => handleSelect({ ...task, _type: 'task' })}
                                                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors group text-left ${selectedIdx === flatIdx ? 'bg-blue-600/20 border border-blue-500/30' : 'hover:bg-slate-800 border border-transparent'}`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="p-1.5 bg-slate-800 text-slate-400 rounded-lg border border-slate-700/40">
                                                                <FileText size={14} />
                                                            </div>
                                                            <div>
                                                                <div className="text-sm font-medium text-slate-50">{task.title}</div>
                                                                <div className="flex items-center gap-2 mt-0.5">
                                                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${prio}`}>{(task.priority || 'medium').toUpperCase()}</span>
                                                                    <span className="text-[10px] text-slate-500">{task.column_id}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </motion.button>
                                                );
                                            })}
                                        </>
                                    )}

                                    {/* Users */}
                                    {results.users.length > 0 && (
                                        <>
                                            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-3 py-1.5 mt-2">Kişiler</div>
                                            {results.users.map((user, i) => {
                                                const flatIdx = results.pages.length + results.tasks.length + i;
                                                return (
                                                    <motion.button
                                                        key={user.id}
                                                        initial={{ opacity: 0, y: 8 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: flatIdx * 0.03 }}
                                                        onClick={() => handleSelect({ ...user, _type: 'user' })}
                                                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors group text-left ${selectedIdx === flatIdx ? 'bg-blue-600/20 border border-blue-500/30' : 'hover:bg-slate-800 border border-transparent'}`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <img src={user.avatar || 'https://i.pravatar.cc/32'} alt={user.name} className="w-7 h-7 rounded-full border border-slate-700" />
                                                            <div>
                                                                <div className="text-sm font-medium text-slate-50">{user.name}</div>
                                                                <div className="text-[10px] text-slate-500">{user.role}</div>
                                                            </div>
                                                        </div>
                                                    </motion.button>
                                                );
                                            })}
                                        </>
                                    )}
                                </div>
                            ) : !loading ? (
                                <div className="py-14 text-center">
                                    <Search className="mx-auto h-8 w-8 text-slate-500 mb-3" />
                                    <p className="text-sm font-medium text-slate-400">Sonuç bulunamadı.</p>
                                    <p className="text-xs text-slate-500 mt-1">Farklı bir arama terimi deneyin.</p>
                                </div>
                            ) : null}
                        </div>

                        <div className="border-t border-slate-700/50 bg-slate-800/50 px-4 py-2.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
                            <div className="flex items-center gap-4">
                                <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-[#111827] border border-slate-700 rounded text-slate-400 shadow-sm">↑</kbd> <kbd className="px-1.5 py-0.5 bg-[#111827] border border-slate-700 rounded text-slate-400 shadow-sm">↓</kbd> Gezin</span>
                                <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-[#111827] border border-slate-700 rounded text-slate-400 shadow-sm">↵</kbd> Seç</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <span className="text-slate-500">{results.total} sonuç</span>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
