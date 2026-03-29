import { useState, useCallback } from 'react';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useToast } from '@/components/shared/Toast';
import { aiTaskWorkflowApi } from '@/lib/api';

export type FlowState = 'initializing' | 'questioning' | 'generating' | 'reviewing' | 'done';

export interface AiMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface DraftTask {
    title: string;
    description: string;
    priority: string;
    points: number;
    tags: string[];
}

export function useAiTaskFlow() {
    const { activeWorkspace } = useWorkspaceStore();
    const { showToast } = useToast();
    const teamId = activeWorkspace?.id;

    const [flowState, setFlowState] = useState<FlowState>('initializing');
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [messages, setMessages] = useState<AiMessage[]>([]);
    const [draftTasks, setDraftTasks] = useState<DraftTask[]>([]);
    const [useContext, setUseContext] = useState(true);

    const startFlow = useCallback(async (initialPrompt: string, withContext: boolean) => {
        if (!teamId) return;
        
        // --- DEBUG START ---
        const lsToken = localStorage.getItem('token');
        console.log("DEBUG TOKEN (localStorage):", lsToken);
        // --- DEBUG END ---

        setFlowState('initializing');
        setUseContext(withContext);
        setMessages([{ role: 'user', content: initialPrompt }]);

        try {
            const data = await aiTaskWorkflowApi.init({
                team_id: teamId,
                initial_prompt: initialPrompt,
                use_context: withContext
            });
            
            setSessionId(data.session_id);
            setMessages(data.messages || []);
            
            if (data.is_done) {
                setDraftTasks(data.draft_tasks || []);
                setFlowState('reviewing');
            } else {
                setFlowState('questioning');
            }
        } catch (error: any) {
            console.error(error);
            const errMsg = error.response?.data?.detail || 'AI bağlantısı kurulamadı.';
            showToast(typeof errMsg === 'string' ? errMsg : 'AI bağlantısı kurulamadı.', 'error');
            setFlowState('done');
        }
    }, [teamId, showToast]);

    const submitAnswer = useCallback(async (answer: string) => {
        if (!sessionId) return;
        
        setMessages(prev => [...prev, { role: 'user', content: answer }]);
        setFlowState('generating');

        try {
            const data = await aiTaskWorkflowApi.answer(sessionId, answer);
            setMessages(data.messages || []);
            
            if (data.is_done) {
                setDraftTasks(data.draft_tasks || []);
                setFlowState('reviewing');
            } else {
                setFlowState('questioning');
            }
        } catch (error: any) {
            console.error(error);
            const errMsg = error.response?.data?.detail || 'Cevap gönderilemedi.';
            showToast(typeof errMsg === 'string' ? errMsg : 'Cevap gönderilemedi.', 'error');
            setFlowState('questioning');
        }
    }, [sessionId, showToast]);

    const commitTasks = useCallback(async () => {
        if (!sessionId || draftTasks.length === 0) return;
        setFlowState('generating');
        try {
            await aiTaskWorkflowApi.commit(sessionId);
            showToast('Görevler panoya eklendi!', 'success');
            setFlowState('done');
        } catch (error: any) {
            console.error(error);
            const errMsg = error.response?.data?.detail || 'Görevler oluşturulurken hata.';
            showToast(typeof errMsg === 'string' ? errMsg : 'Görevler oluşturulurken hata.', 'error');
            setFlowState('reviewing');
        }
    }, [sessionId, draftTasks, showToast]);
    
    const resetFlow = useCallback(() => {
        setFlowState('initializing');
        setSessionId(null);
        setMessages([]);
        setDraftTasks([]);
    }, []);

    const updateDraftTask = (index: number, updated: DraftTask) => {
        setDraftTasks(prev => {
            const clone = [...prev];
            clone[index] = updated;
            return clone;
        });
    };
    
    const removeDraftTask = (index: number) => {
        setDraftTasks(prev => prev.filter((_, i) => i !== index));
    }

    return {
        flowState,
        messages,
        draftTasks,
        useContext,
        startFlow,
        submitAnswer,
        commitTasks,
        resetFlow,
        updateDraftTask,
        removeDraftTask,
        setFlowState
    };
}
