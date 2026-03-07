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

export interface User {
    id: number;
    name: string;
    avatar_url: string;
    role: string;
    workload: number;
    workload_status: string;
    workload_color: string;
}

export interface Notification {
    id: number;
    message: string;
    type: string;
    is_read: number;
    created_at: string;
}

export interface WorkflowNode {
    id: string;
    name: string;
    phase: number;
    phase_label: string;
    team: string;
    progress: number;
    status: string;
    position_x: number;
    position_y: number;
    note?: string;
}

export interface WorkflowDependency {
    id: number;
    from_node_id: string;
    to_node_id: string;
    stroke_color: string;
    is_dashed: number;
    path_data: string;
}

export interface Bottleneck {
    id: number;
    name: string;
    team: string;
    severity: string;
    description: string;
}

export interface WorkflowStat {
    key: string;
    label: string;
    value: string;
    sub_text: string;
    sub_color: string;
}

export interface HealthStat {
    key: string;
    title: string;
    value: string;
    sub_text: string;
    trend: string;
    is_alert: number;
    icon: string;
}

export interface Department {
    id: number;
    name: string;
    score: number;
    bar_color: string;
    position: number;
}

export interface RoiItem {
    id: number;
    name: string;
    icon: string;
    workspace: string;
    dev_cost: string;
    adoption_rate: string;
    revenue_impact: string;
    health_status: string;
    health_color: string;
}

export interface RiskStat {
    key: string;
    title: string;
    value: string;
    unit: string;
    trend: string;
    trend_up: number;
    icon: string;
    icon_color: string;
    has_bar: number;
}

export interface RiskScenario {
    id: number;
    type: string;
    name: string;
    estimated_end: string;
    cost_diff: string;
    confidence: number;
    is_active: number;
    dot_color: string;
}

export interface RiskHeatmap {
    id: number;
    position: number;
    color_class: string;
    value: number;
}

export interface RiskTimeline {
    id: number;
    label: string;
    value: number;
    is_current: number;
    position: number;
}

export interface AiSuggestion {
    id: number;
    context: string;
    title: string;
    impact: string;
    description: string;
    recommendation: string;
}

export interface SimulationStatChange {
    key: string;
    title: string;
    oldValue: string;
    newValue: string;
}

export interface SimulationScenarioChange {
    name: string;
    type: string;
    oldConfidence: number;
    newConfidence: number;
}

export interface SimulationTimelineChange {
    label: string;
    oldValue: number;
    newValue: number;
}

export interface SimulationResult {
    timestamp: string;
    riskLevel: string;
    statChanges: SimulationStatChange[];
    timelineChanges: SimulationTimelineChange[];
    scenarioChanges: SimulationScenarioChange[];
    summary: string;
}

export interface ProjectVelocity {
    id: number;
    period: string;
    value: number;
    position: number;
}

export interface BottleneckMapNode {
    id: number;
    name: string;
    delay: string;
    is_critical: number;
    position_pct_x: number;
    position_pct_y: number;
    is_center: number;
}

export interface AiInsight {
    id: number;
    context: string;
    title: string;
    description: string;
    created_at: string;
}

export interface DashboardSummary {
    health: { score: string; trend: string };
    bottlenecks: { count: number };
    risk: { confidence: string };
    global: { healthScore: string; healthTrend: string };
    totalDelayDays: string;
    userXp: string;
}

export interface TaskStats {
    total: number;
    done: number;
    byColumn: { id: string; title: string; count: number }[];
}

// --- API modules ---

export const tasksApi = {
    getAll: () => fetchApi<Task[]>('/tasks'),
    getColumns: () => fetchApi<Column[]>('/columns'),
    getStats: () => fetchApi<TaskStats>('/tasks/stats'),
    getById: (id: string) => fetchApi<Task>(`/tasks/${id}`),
    create: (data: Partial<Task>) => fetchApi<Task>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Task>) => fetchApi<Task>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    move: (id: string, column_id: string) => fetchApi<Task>(`/tasks/${id}/move`, { method: 'PATCH', body: JSON.stringify({ column_id }) }),
    delete: (id: string) => fetchApi<{ success: boolean }>(`/tasks/${id}`, { method: 'DELETE' }),
};

export const workflowApi = {
    getNodes: () => fetchApi<WorkflowNode[]>('/workflow/nodes'),
    getDependencies: () => fetchApi<WorkflowDependency[]>('/workflow/dependencies'),
    getBottlenecks: () => fetchApi<Bottleneck[]>('/workflow/bottlenecks'),
    getStats: () => fetchApi<WorkflowStat[]>('/workflow/stats'),
    getVelocity: () => fetchApi<ProjectVelocity[]>('/workflow/velocity'),
    getAiInsights: () => fetchApi<AiInsight[]>('/workflow/ai-insights'),
    getAiSuggestions: () => fetchApi<AiSuggestion[]>('/workflow/ai-suggestions'),
    updateNode: (id: string, data: Partial<WorkflowNode>) => fetchApi<WorkflowNode>(`/workflow/nodes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    createNode: (data: Partial<WorkflowNode> & { id: string; name: string }) => fetchApi<WorkflowNode>('/workflow/nodes', { method: 'POST', body: JSON.stringify(data) }),
    deleteNode: (id: string) => fetchApi<{ success: boolean }>(`/workflow/nodes/${id}`, { method: 'DELETE' }),
    createDependency: (data: { from_node_id: string; to_node_id: string; stroke_color?: string; is_dashed?: boolean; path_data?: string }) => fetchApi<WorkflowDependency>('/workflow/dependencies', { method: 'POST', body: JSON.stringify(data) }),
    deleteDependency: (id: number) => fetchApi<{ success: boolean }>(`/workflow/dependencies/${id}`, { method: 'DELETE' }),
};

export const healthApi = {
    getStats: () => fetchApi<HealthStat[]>('/health/stats'),
    getDepartments: () => fetchApi<Department[]>('/health/departments'),
    getRoi: () => fetchApi<RoiItem[]>('/health/roi'),
    getBottleneckMap: () => fetchApi<BottleneckMapNode[]>('/health/bottleneck-map'),
    getAiInsight: () => fetchApi<AiInsight>('/health/ai-insight'),
};

export const riskApi = {
    getStats: () => fetchApi<RiskStat[]>('/risk/stats'),
    getTimeline: () => fetchApi<RiskTimeline[]>('/risk/timeline'),
    getHeatmap: () => fetchApi<RiskHeatmap[]>('/risk/heatmap'),
    getScenarios: () => fetchApi<RiskScenario[]>('/risk/scenarios'),
    getSuggestions: () => fetchApi<AiSuggestion[]>('/risk/suggestions'),
    runSimulation: () => fetchApi<SimulationResult>('/risk/simulate', { method: 'POST' }),
};

export const usersApi = {
    getAll: () => fetchApi<User[]>('/users'),
    getById: (id: number) => fetchApi<User>(`/users/${id}`),
    update: (id: number, data: Partial<User>) => fetchApi<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

export const notificationsApi = {
    getAll: () => fetchApi<Notification[]>('/notifications'),
    getUnreadCount: () => fetchApi<{ count: number }>('/notifications/unread-count'),
    markAsRead: (id: number) => fetchApi<{ success: boolean }>(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllAsRead: () => fetchApi<{ success: boolean }>('/notifications/read-all', { method: 'PATCH' }),
};

export const dashboardApi = {
    getSummary: () => fetchApi<DashboardSummary>('/dashboard/summary'),
};
