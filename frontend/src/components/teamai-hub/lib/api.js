const API_BASE = '/teamai-api';

async function fetchApi(endpoint, options) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
    });
    if (!res.ok) {
        throw new Error(`API error: ${res.status} ${res.statusText}`);
    }
    return res.json();
}

// --- API modules ---

export const tasksApi = {
    getAll: () => fetchApi('/tasks'),
    getColumns: () => fetchApi('/columns'),
    getStats: () => fetchApi('/tasks/stats'),
    getById: (id) => fetchApi(`/tasks/${id}`),
    create: (data) => fetchApi('/tasks', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => fetchApi(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    move: (id, column_id) => fetchApi(`/tasks/${id}/move`, { method: 'PATCH', body: JSON.stringify({ column_id }) }),
    delete: (id) => fetchApi(`/tasks/${id}`, { method: 'DELETE' }),
};

export const workflowApi = {
    getNodes: () => fetchApi('/workflow/nodes'),
    getDependencies: () => fetchApi('/workflow/dependencies'),
    getBottlenecks: () => fetchApi('/workflow/bottlenecks'),
    getStats: () => fetchApi('/workflow/stats'),
    getVelocity: () => fetchApi('/workflow/velocity'),
    getAiInsights: () => fetchApi('/workflow/ai-insights'),
    getAiSuggestions: () => fetchApi('/workflow/ai-suggestions'),
    updateNode: (id, data) => fetchApi(`/workflow/nodes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    createNode: (data) => fetchApi('/workflow/nodes', { method: 'POST', body: JSON.stringify(data) }),
    deleteNode: (id) => fetchApi(`/workflow/nodes/${id}`, { method: 'DELETE' }),
    createDependency: (data) => fetchApi('/workflow/dependencies', { method: 'POST', body: JSON.stringify(data) }),
    deleteDependency: (id) => fetchApi(`/workflow/dependencies/${id}`, { method: 'DELETE' }),
};

export const healthApi = {
    getStats: () => fetchApi('/health/stats'),
    getDepartments: () => fetchApi('/health/departments'),
    getRoi: () => fetchApi('/health/roi'),
    getBottleneckMap: () => fetchApi('/health/bottleneck-map'),
    getAiInsight: () => fetchApi('/health/ai-insight'),
};

export const riskApi = {
    getStats: () => fetchApi('/risk/stats'),
    getTimeline: () => fetchApi('/risk/timeline'),
    getHeatmap: () => fetchApi('/risk/heatmap'),
    getScenarios: () => fetchApi('/risk/scenarios'),
    getSuggestions: () => fetchApi('/risk/suggestions'),
    runSimulation: () => fetchApi('/risk/simulate', { method: 'POST' }),
};

export const usersApi = {
    getAll: () => fetchApi('/users'),
    getById: (id) => fetchApi(`/users/${id}`),
    update: (id, data) => fetchApi(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

export const notificationsApi = {
    getAll: () => fetchApi('/notifications'),
    getUnreadCount: () => fetchApi('/notifications/unread-count'),
    markAsRead: (id) => fetchApi(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllAsRead: () => fetchApi('/notifications/read-all', { method: 'PATCH' }),
};

export const dashboardApi = {
    getSummary: () => fetchApi('/dashboard/summary'),
};
