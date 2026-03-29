import { DraftTask } from '../hooks/useAiTaskFlow';
import { Pencil, Trash2, Tag, AlertTriangle } from 'lucide-react';

interface AiTaskPreviewProps {
    tasks: DraftTask[];
    onUpdate: (idx: number, updated: DraftTask) => void;
    onRemove: (idx: number) => void;
}

const PRIORITY_COLORS: Record<string, string> = {
    urgent: 'bg-red-50 text-red-600 border-red-200',
    high: 'bg-orange-50 text-orange-600 border-orange-200',
    medium: 'bg-amber-50 text-amber-600 border-amber-200',
    low: 'bg-slate-50 text-slate-500 border-slate-200'
};

export function AiTaskPreview({ tasks, onUpdate, onRemove }: AiTaskPreviewProps) {
    if (tasks.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 bg-slate-50 rounded-2xl border border-slate-200 text-slate-500">
                Hiç görev önerisi bulunamadı.
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs">
                    {tasks.length}
                </span>
                Oluşturulacak Görevler
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tasks.map((task, idx) => (
                    <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm relative group hover:shadow-md transition-shadow">
                        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                            <button 
                                onClick={() => onRemove(idx)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50"
                                title="Görevi sil"
                            >
                                <Trash2 size={14} />
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-2 mb-2 pr-10">
                            <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border flex items-center gap-1 ${PRIORITY_COLORS[task.priority.toLowerCase()] || PRIORITY_COLORS.medium}`}>
                                {task.priority === 'urgent' && <AlertTriangle size={10} />}
                                {task.priority}
                            </span>
                            <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                                {task.points} SP
                            </span>
                        </div>

                        <h4 className="font-semibold text-sm text-slate-900 mb-1">{task.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-3 mb-3 leading-relaxed">
                            {task.description}
                        </p>

                        <div className="flex flex-wrap gap-1 mt-auto">
                            {task.tags.map((tag, tagIdx) => (
                                <span key={tagIdx} className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded flex items-center border border-slate-200">
                                    <Tag size={10} className="mr-1 opacity-70" /> {tag}
                                </span>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
