'use client';

import { useState, useCallback } from 'react';
import { X, Sparkles, AlertCircle, LibraryBig, Loader2, Wand2 } from 'lucide-react';
import { useAiTaskFlow } from '../hooks/useAiTaskFlow';
import { AiChatInterface } from './AiChatInterface';
import { AiTaskPreview } from './AiTaskPreview';

interface AiTaskDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onTasksCreated?: () => void;
}

export function AiTaskDialog({ isOpen, onClose, onTasksCreated }: AiTaskDialogProps) {
    const {
        flowState,
        messages,
        draftTasks,
        useContext,
        startFlow,
        submitAnswer,
        commitTasks,
        resetFlow,
        updateDraftTask,
        removeDraftTask
    } = useAiTaskFlow();

    const [initialPrompt, setInitialPrompt] = useState('');
    const [withContext, setWithContext] = useState(true);

    const handleClose = useCallback(() => {
        resetFlow();
        setInitialPrompt('');
        onClose();
    }, [onClose, resetFlow]);

    const handleStart = () => {
        if (!initialPrompt.trim()) return;
        startFlow(initialPrompt.trim(), withContext);
    };

    const handleCommit = async () => {
        await commitTasks();
        if (onTasksCreated) onTasksCreated();
        setTimeout(handleClose, 1000);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden m-4 relative animate-scaleIn">
                
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-purple-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-violet-600/10 text-violet-600 flex items-center justify-center">
                            <Sparkles size={20} strokeWidth={2.5} />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-800">AI ile Görev Oluştur</h2>
                            <p className="text-xs text-slate-500 font-medium tracking-wide">Akıllı Proje Asistanı</p>
                        </div>
                    </div>
                    <button onClick={handleClose} className="p-2 text-slate-400 hover:bg-slate-200/50 hover:text-slate-700 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Body Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30">
                    
                    {flowState === 'initializing' && (
                        <div className="max-w-2xl mx-auto py-8">
                            <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm mb-6">
                                <h3 className="text-slate-800 font-semibold mb-2">Nasıl görevler eklemek istersin?</h3>
                                <p className="text-sm text-slate-500 mb-4">Bir özellik düşünün ve bırakın AI sizin için bunu küçük parçalı, tahmini puanlanmış görevlere dönüştürsün.</p>
                                
                                <textarea
                                    value={initialPrompt}
                                    onChange={(e) => setInitialPrompt(e.target.value)}
                                    placeholder="Örn: Kullanıcıların şifremi unuttum akışını tamamlaması gerekiyor. Hem frontend tasarımı hem backend mail altyapısını kurmamız lazım..."
                                    className="w-full h-32 p-4 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400/30 mb-4 text-slate-800"
                                />

                                <label className="flex items-center gap-3 p-3 border border-blue-100 bg-blue-50/30 rounded-xl cursor-pointer hover:bg-blue-50/60 transition-colors">
                                    <input 
                                        type="checkbox" 
                                        checked={withContext}
                                        onChange={(e) => setWithContext(e.target.checked)}
                                        className="w-4 h-4 rounded text-violet-600 focus:ring-blue-500 cursor-pointer"
                                    />
                                    <div>
                                        <p className="font-semibold text-sm text-blue-900 flex items-center gap-1.5"><LibraryBig size={16} /> Panodaki mevcut görevleri incele</p>
                                        <p className="text-xs text-violet-600/70 mt-0.5">Sistemdeki son 50 görevi okuyup eksiklikleri tespit etmesine izin verin.</p>
                                    </div>
                                </label>
                            </div>

                            <button
                                onClick={handleStart}
                                disabled={!initialPrompt.trim()}
                                className="w-full py-3.5 bg-violet-600 font-semibold text-white rounded-xl shadow-md hover:bg-violet-500 transition-all hover:shadow-lg disabled:opacity-50 disabled:shadow-none flex justify-center items-center gap-2"
                            >
                                <Wand2 size={18} /> Asistanı Başlat
                            </button>
                        </div>
                    )}

                    {(flowState === 'questioning' || flowState === 'generating' || flowState === 'thinking' || flowState === 'done') && (
                        <div className="h-full flex flex-col md:max-w-3xl mx-auto">
                            <AiChatInterface 
                                messages={messages}
                                isLoading={flowState === 'thinking'}
                                onSubmit={submitAnswer}
                            />
                        </div>
                    )}

                    {flowState === 'reviewing' && (
                        <div className="flex flex-col gap-6">
                            <div className="flex items-center justify-between bg-blue-50 text-blue-800 p-4 rounded-xl border border-blue-100">
                                <div className="flex items-center gap-2">
                                    <AlertCircle size={20} />
                                    <span className="font-medium text-sm">Görevi oluşturmadan önce lütfen taslakları gözden geçirin.</span>
                                </div>
                            </div>
                            
                            <AiTaskPreview 
                                tasks={draftTasks}
                                onUpdate={updateDraftTask}
                                onRemove={removeDraftTask}
                            />

                            <div className="flex justify-end gap-3 sticky bottom-0 pt-4 bg-slate-50/30 backdrop-blur-sm">
                                <button onClick={() => submitAnswer("Bence bu yeterli değil, farklı şeyler de sormalısın.")} className="px-5 py-2.5 rounded-xl font-medium text-slate-600 hover:bg-slate-200 transition-colors border border-slate-200 bg-white shadow-sm">
                                    Değişiklik İste
                                </button>
                                <button onClick={handleCommit} className="px-6 py-2.5 rounded-xl font-semibold text-white bg-violet-600 hover:bg-violet-500 shadow-md transition-all flex items-center gap-2">
                                    <Sparkles size={16} /> Görevleri Ekle
                                </button>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}
