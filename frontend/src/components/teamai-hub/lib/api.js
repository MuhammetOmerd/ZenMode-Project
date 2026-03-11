const API_BASE = '/teamai-api';

async function fetchApi(endpoint, options) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
    });
    if (!res.ok) {
        throw new Error(`API error: ${res.status} ${res.statusText}`);
    }
    // Handle file downloads (blob responses)
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/plain') || contentType.includes('text/csv')) {
        return res.text();
    }
    return res.json();
}

// Helper for file download
async function downloadFile(endpoint, filename) {
    const res = await fetch(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// --- API modules ---

export const tasksApi = {
    getAll: (params) => {
        const qs = params ? '?' + new URLSearchParams(params).toString() : '';
        return fetchApi(`/tasks${qs}`);
    },
    getColumns: () => fetchApi('/columns'),
    getStats: () => fetchApi('/tasks/stats'),
    getById: (id) => fetchApi(`/tasks/${id}`),
    create: (data) => fetchApi('/tasks', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => fetchApi(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    move: (id, column_id) => fetchApi(`/tasks/${id}/move`, { method: 'PATCH', body: JSON.stringify({ column_id }) }),
    delete: (id) => fetchApi(`/tasks/${id}`, { method: 'DELETE' }),
    batch: (data) => fetchApi('/tasks/batch', { method: 'POST', body: JSON.stringify(data) }),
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
    getAll: (includeDynamic = false) => fetchApi(`/notifications${includeDynamic ? '?include_dynamic=true' : ''}`),
    getUnreadCount: () => fetchApi('/notifications/unread-count'),
    markAsRead: (id) => fetchApi(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllAsRead: () => fetchApi('/notifications/read-all', { method: 'PATCH' }),
    create: (data) => fetchApi('/notifications', { method: 'POST', body: JSON.stringify(data) }),
    delete: (id) => fetchApi(`/notifications/${id}`, { method: 'DELETE' }),
};

export const dashboardApi = {
    getSummary: () => fetchApi('/dashboard/summary'),
};

export const searchApi = {
    search: (query, type = 'all') => fetchApi(`/search?q=${encodeURIComponent(query)}&type=${type}`),
};

export const activityApi = {
    getAll: (params) => {
        const qs = params ? '?' + new URLSearchParams(params).toString() : '';
        return fetchApi(`/activity${qs}`);
    },
    log: (data) => fetchApi('/activity', { method: 'POST', body: JSON.stringify(data) }),
    clear: () => fetchApi('/activity', { method: 'DELETE' }),
};

export const exportApi = {
    downloadDashboard: () => downloadFile('/export/dashboard', `teamai-rapor-${new Date().toISOString().slice(0, 10)}.txt`),
    downloadJSON: () => downloadFile('/export/json', `teamai-export-${new Date().toISOString().slice(0, 10)}.json`),
    downloadCSV: () => downloadFile('/export/csv', `teamai-tasks-${new Date().toISOString().slice(0, 10)}.csv`),
};
