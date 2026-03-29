import { useState, useCallback } from 'react';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useToast } from '@/components/shared/Toast';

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
    
    // Config: determine your API base url. Assuming `/api/v1` is proxied or directly accessible.
    // Use NEXT_PUBLIC_API_URL if applicable, normally relative paths work if next.config proxies it.
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

    const startFlow = useCallback(async (initialPrompt: string, withContext: boolean) => {
        if (!teamId) return;
        setFlowState('initializing');
        setUseContext(withContext);
        setMessages([{ role: 'user', content: initialPrompt }]);

        try {
            const res = await fetch(`${baseUrl}/ai-task-workflow/init`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zenteam-token')}` },
                body: JSON.stringify({ team_id: teamId, initial_prompt: initialPrompt, use_context: withContext })
            });
            if (!res.ok) {
                let errMsg = 'Failed to initialize AI workflow';
                try {
                    const errorData = await res.json();
                    errMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail || errorData);
                } catch (e) {
                    console.error("Could not parse error response", e);
                }
                throw new Error(errMsg);
            }
            
            const data = await res.json();
            setSessionId(data.session_id);
            setMessages(data.messages || []);
            
            if (data.is_done) {
                setDraftTasks(data.draft_tasks || []);
                setFlowState('reviewing');
            } else {
                setFlowState('questioning');
            }
        } catch (error) {
            console.error(error);
            showToast('AI bağlantısı kurulamadı.', 'error');
            setFlowState('done');
        }
    }, [teamId, baseUrl, showToast]);

    const submitAnswer = useCallback(async (answer: string) => {
        if (!sessionId) return;
        
        // Optimistic update
        setMessages(prev => [...prev, { role: 'user', content: answer }]);
        setFlowState('generating'); // Show loading while waiting

        try {
            const res = await fetch(`${baseUrl}/ai-task-workflow/${sessionId}/answer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zenteam-token')}` },
                body: JSON.stringify({ answer })
            });
            if (!res.ok) {
                let errMsg = 'Failed to submit answer';
                try {
                    const errorData = await res.json();
                    errMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail || errorData);
                } catch (e) {
                    console.error("Could not parse error response", e);
                }
                throw new Error(errMsg);
            }
            
            const data = await res.json();
            setMessages(data.messages || []);
            
            if (data.is_done) {
                setDraftTasks(data.draft_tasks || []);
                setFlowState('reviewing');
            } else {
                setFlowState('questioning');
            }
        } catch (error) {
            console.error(error);
            showToast('Cevap gönderilemedi.', 'error');
            setFlowState('questioning');
        }
    }, [sessionId, baseUrl, showToast]);

    const commitTasks = useCallback(async () => {
        if (!sessionId || draftTasks.length === 0) return;
        setFlowState('generating');
        try {
            const res = await fetch(`${baseUrl}/ai-task-workflow/${sessionId}/commit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zenteam-token')}` }
            });
            if (!res.ok) {
                let errMsg = 'Failed to commit tasks';
                try {
                    const errorData = await res.json();
                    errMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail || errorData);
                } catch (e) {
                    console.error("Could not parse error response", e);
                }
                throw new Error(errMsg);
            }
            
            showToast('Görevler panoya eklendi!', 'success');
            setFlowState('done');
        } catch (error) {
            console.error(error);
            showToast('Görevler oluşturulurken hata.', 'error');
            setFlowState('reviewing');
        }
    }, [sessionId, draftTasks, baseUrl, showToast]);
    
    const resetFlow = useCallback(() => {
        setFlowState('initializing');
        setSessionId(null);
        setMessages([]);
        setDraftTasks([]);
    }, []);

    // Allows modifying drafts before commit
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
