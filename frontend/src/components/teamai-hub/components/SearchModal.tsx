import React, { useEffect, useState } from 'react';
import { Search, Command, LayoutDashboard, Activity, Network, ShieldAlert, FileText, Settings, X, ChevronRight } from 'lucide-react';
import { PageId } from '../App';

interface SearchModalProps {
    isOpen: boolean;
    onClose: () => void;
    // Note: we can't easily navigate from here without lifting state or context,
    // but we can simulate the UI for now as requested ("sadece butonları calıştır").
}

const SEARCH_RESULTS = [
    { id: '1', title: 'Ana Panel', type: 'Sayfa', icon: LayoutDashboard },
    { id: '2', title: 'İş Akışı & Bağımlılık', type: 'Sayfa', icon: Network },
    { id: '3', title: 'Sağlık Matrisi', type: 'Sayfa', icon: Activity },
    { id: '4', title: 'Risk Simülasyonu', type: 'Sayfa', icon: ShieldAlert },
    { id: '5', title: 'API Entegrasyonu Tamamla', type: 'Görev', icon: FileText },
    { id: '6', title: 'Sistem Ayarları', type: 'Kısayol', icon: Settings },
];

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
    const [query, setQuery] = useState('');

    // Handle Cmd+K
    useEffect(() => {
        const down = (e: KeyboardEvent) => {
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
            <div className="absolute inset-0 bg-zinc-900/40 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-zinc-200/50">
                <div className="flex items-center px-4 py-3 border-b border-zinc-100">
                    <Search className="text-zinc-400 mr-3" size={20} />
                    <input
                        autoFocus
                        type="text"
                        className="flex-1 bg-transparent outline-none text-zinc-900 placeholder:text-zinc-400 text-base"
                        placeholder="Ne arıyorsunuz? Görevler, sayfalar veya komutlar..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 bg-zinc-100 border border-zinc-200 rounded">
                        ESC
                    </kbd>
                </div>

                <div className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2">
                    {filtered.length > 0 ? (
                        <div className="space-y-1">
                            <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider px-3 py-2">
                                Sonuçlar
                            </div>
                            {filtered.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={onClose}
                                        className="w-full flex items-center justify-between px-3 py-3 hover:bg-zinc-50 rounded-xl transition-colors group text-left"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-zinc-100 text-zinc-600 rounded-lg group-hover:bg-white group-hover:shadow-sm transition-all border border-transparent group-hover:border-zinc-200/50">
                                                <Icon size={16} />
                                            </div>
                                            <div>
                                                <div className="text-sm font-medium text-zinc-900">{item.title}</div>
                                                <div className="text-[11px] text-zinc-500">{item.type}</div>
                                            </div>
                                        </div>
                                        <ChevronRight size={16} className="text-zinc-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="py-14 text-center">
                            <Search className="mx-auto h-8 w-8 text-zinc-300 mb-3" />
                            <p className="text-sm font-medium text-zinc-500">Sonuç bulunamadı.</p>
                            <p className="text-xs text-zinc-400 mt-1">Farklı bir arama terimi deneyin.</p>
                        </div>
                    )}
                </div>

                <div className="border-t border-zinc-100 bg-zinc-50/50 px-4 py-3 flex items-center justify-between text-[11px] font-medium text-zinc-500">
                    <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-white border border-zinc-200 rounded text-zinc-600 shadow-sm">↑</kbd> <kbd className="px-1.5 py-0.5 bg-white border border-zinc-200 rounded text-zinc-600 shadow-sm">↓</kbd> Gezin</span>
                        <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-white border border-zinc-200 rounded text-zinc-600 shadow-sm">↵</kbd> Seç</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Command size={11} className="mr-0.5" /> K ile aç
                    </div>
                </div>
            </div>
        </div>
    );
}
