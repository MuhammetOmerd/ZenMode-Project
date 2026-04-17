import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2 } from 'lucide-react';

interface AiChatInterfaceProps {
    messages: { role: 'user' | 'assistant'; content: string }[];
    isLoading: boolean;
    onSubmit: (message: string) => void;
}

export function AiChatInterface({ messages, isLoading, onSubmit }: AiChatInterfaceProps) {
    const [input, setInput] = useState('');
    const endRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    const handleSend = () => {
        if (!input.trim() || isLoading) return;
        onSubmit(input.trim());
        setInput('');
    };

    return (
        <div className="flex flex-col h-full bg-slate-50/50 rounded-2xl overflow-hidden border border-slate-200">
            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 && !isLoading && (
                    <div className="h-full flex items-center justify-center text-slate-400 text-sm italic">
                        Henüz bir mesaj yok. Lütfen bekleyin...
                    </div>
                )}
                
                {messages.map((msg, idx) => (
                    <div key={idx} className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
                        <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${msg.role === 'user' ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-600'}`}>
                            {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                        </div>
                        <div className={`px-4 py-2.5 rounded-2xl text-sm ${
                            msg.role === 'user' 
                            ? 'bg-violet-600 text-white rounded-tr-none' 
                            : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-sm'
                        }`}>
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                        </div>
                    </div>
                ))}
                
                {isLoading && (
                    <div className="flex gap-3 max-w-[85%]">
                        <div className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-slate-200 text-slate-600">
                            <Bot size={16} />
                        </div>
                        <div className="px-5 py-3 rounded-2xl text-sm bg-white border border-slate-200 text-slate-600 rounded-tl-none shadow-sm flex items-center gap-2">
                            <Loader2 size={16} className="animate-spin" />
                            <span>Düşünüyor...</span>
                        </div>
                    </div>
                )}
                <div ref={endRef} />
            </div>

            {/* Input Area */}
            <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); }}
                    placeholder="Cevabınızı yazın veya detay verin..."
                    className="flex-1 px-4 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/30 text-slate-800"
                    disabled={isLoading}
                />
                <button
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    className="p-2.5 bg-violet-600 text-white rounded-xl hover:bg-violet-500 transition-colors disabled:opacity-50"
                >
                    <Send size={18} />
                </button>
            </div>
        </div>
    );
}
