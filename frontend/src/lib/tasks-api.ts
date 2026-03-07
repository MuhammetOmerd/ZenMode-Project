const API_BASE = 'http://localhost:3001/api';

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
    });
    if (!res.ok) {
        throw new Error(`API error: ${res.status} ${res.statusText}`);
    }
    return res.json();
}

// --- Types ---

export interface Column {
    id: string;
    title: string;
    position: number;
    count: number;
}

export interface Task {
    id: string;
    title: string;
    column_id: string;
    points: number;
    tags: string[];
    assignee_avatar: string;
    comments_count: number;
    attachments_count: number;
    ai_suggestion: string | null;
    ai_warning: string | null;
    progress: number | null;
    priority: string;
    created_at: string;
    updated_at: string;
}

export interface DashboardSummary {
    health: { score: string; trend: string };
    bottlenecks: { count: number };
    risk: { confidence: string };
    global: { healthScore: string; healthTrend: string };
    totalDelayDays: string;
    userXp: string;
}

// --- API modules ---

export const tasksApi = {
    getAll: () => fetchApi<Task[]>('/tasks'),
    getColumns: () => fetchApi<Column[]>('/columns'),
    getById: (id: string) => fetchApi<Task>(`/tasks/${id}`),
    create: (data: Partial<Task>) => fetchApi<Task>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Task>) => fetchApi<Task>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    move: (id: string, column_id: string) => fetchApi<Task>(`/tasks/${id}/move`, { method: 'PATCH', body: JSON.stringify({ column_id }) }),
    delete: (id: string) => fetchApi<{ success: boolean }>(`/tasks/${id}`, { method: 'DELETE' }),
};

export const dashboardApi = {
    getSummary: () => fetchApi<DashboardSummary>('/dashboard/summary'),
};
