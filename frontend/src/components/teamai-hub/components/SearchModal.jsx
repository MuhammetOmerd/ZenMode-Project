import React, { useEffect, useState } from 'react';
import { Search, Command, LayoutDashboard, Activity, Network, ShieldAlert, FileText, Settings, X, ChevronRight } from 'lucide-react';


const SEARCH_RESULTS = [
    { id: '1', title: 'Ana Panel', type: 'Sayfa', icon: LayoutDashboard },
    { id: '2', title: 'İş Akışı & Bağımlılık', type: 'Sayfa', icon: Network },
    { id: '3', title: 'Sağlık Matrisi', type: 'Sayfa', icon: Activity },
    { id: '4', title: 'Risk Simülasyonu', type: 'Sayfa', icon: ShieldAlert },
    { id: '5', title: 'API Entegrasyonu Tamamla', type: 'Görev', icon: FileText },
    { id: '6', title: 'Sistem Ayarları', type: 'Kısayol', icon: Settings },
];

export default function SearchModal({ isOpen, onClose }) {
    const [query, setQuery] = useState('');

    // Handle Cmd+K
    useEffect(() => {
        const down = (e) => {
            if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (isOpen) onClose();
                // The open logic will be handled in Header.tsx via its own useEffect
            }
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };

        document.addEventListener('keydown', down);
        return () => document.removeEventListener('keydown', down);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const filtered = SEARCH_RESULTS.filter(r => r.title.toLowerCase().includes(query.toLowerCase()));

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 sm:px-0">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className="relative bg-[#0d1321] rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-700/40">
                <div className="flex items-center px-4 py-3 border-b border-slate-700/50">
                    <Search className="text-slate-500 mr-3" size={20} />
                    <input
                        autoFocus
                        type="text"
                        className="flex-1 bg-slate-800/50 outline-none text-slate-50 placeholder:text-slate-500 text-base"
                        placeholder="Ne arıyorsunuz? Görevler, sayfalar veya komutlar..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-slate-800 border border-slate-700 rounded">
                        ESC
                    </kbd>
                </div>

                <div className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2">
                    {filtered.length > 0 ? (
                        <div className="space-y-1">
                            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                                Sonuçlar
                            </div>
                            {filtered.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={onClose}
                                        className="w-full flex items-center justify-between px-3 py-3 hover:bg-slate-800 rounded-xl transition-colors group text-left"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-slate-800 text-slate-400 rounded-lg group-hover:bg-[#111827] group-hover:shadow-lg transition-all border border-transparent group-hover:border-slate-700/40">
                                                <Icon size={16} />
                                            </div>
                                            <div>
                                                <div className="text-sm font-medium text-slate-50">{item.title}</div>
                                                <div className="text-[11px] text-slate-400">{item.type}</div>
                                            </div>
                                        </div>
                                        <ChevronRight size={16} className="text-slate-500 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="py-14 text-center">
                            <Search className="mx-auto h-8 w-8 text-slate-500 mb-3" />
                            <p className="text-sm font-medium text-slate-400">Sonuç bulunamadı.</p>
                            <p className="text-xs text-slate-500 mt-1">Farklı bir arama terimi deneyin.</p>
                        </div>
                    )}
                </div>

                <div className="border-t border-slate-700/50 bg-slate-800/50 px-4 py-3 flex items-center justify-between text-[11px] font-medium text-slate-400">
                    <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-[#111827] border border-slate-700 rounded text-slate-400 shadow-sm">↑</kbd> <kbd className="px-1.5 py-0.5 bg-[#111827] border border-slate-700 rounded text-slate-400 shadow-sm">↓</kbd> Gezin</span>
                        <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-[#111827] border border-slate-700 rounded text-slate-400 shadow-sm">↵</kbd> Seç</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Command size={11} className="mr-0.5" /> K ile aç
                    </div>
                </div>
            </div>
        </div>
    );
}
