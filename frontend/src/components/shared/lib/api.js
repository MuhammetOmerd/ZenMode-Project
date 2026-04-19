const API_BASE = '/api';

async function fetchApi(endpoint, options = {}) {
    // Read auth token (client-side only)
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const { headers: extraHeaders, ...restOptions } = options;

    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            ...(extraHeaders || {}),
        },
        ...restOptions,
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
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
    });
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
    getAll: (teamId, params) => {
        const base = { team_id: teamId, ...params };
        const qs = '?' + new URLSearchParams(base).toString();
        return fetchApi(`/tasks${qs}`);
    },
    getColumns: (teamId) => fetchApi(`/columns?team_id=${teamId}`),
    getStats: (teamId) => fetchApi(`/tasks/stats?team_id=${teamId}`),
    getById: (id, teamId) => fetchApi(`/tasks/${id}?team_id=${teamId}`),
    create: (data, teamId) => fetchApi(`/tasks?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data, teamId) => fetchApi(`/tasks/${id}?team_id=${teamId}`, { method: 'PUT', body: JSON.stringify(data) }),
    move: (id, column_id, teamId) => fetchApi(`/tasks/${id}/move?team_id=${teamId}`, { method: 'PATCH', body: JSON.stringify({ column_id }) }),
    delete: (id, teamId) => fetchApi(`/tasks/${id}?team_id=${teamId}`, { method: 'DELETE' }),
    batch: (data, teamId) => fetchApi(`/tasks/batch?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(data) }),
};

export const workflowApi = {
    getNodes: (teamId) => fetchApi(`/workflow/nodes?team_id=${teamId}`),
    getDependencies: (teamId) => fetchApi(`/workflow/dependencies?team_id=${teamId}`),
    getBottlenecks: (teamId) => fetchApi(`/workflow/bottlenecks?team_id=${teamId}`),
    getStats: (teamId) => fetchApi(`/workflow/stats?team_id=${teamId}`),
    getVelocity: (teamId) => fetchApi(`/workflow/velocity?team_id=${teamId}`),
    getAiInsights: (teamId) => fetchApi(`/workflow/ai-insights?team_id=${teamId}`),
    getAiSuggestions: (teamId) => fetchApi(`/workflow/ai-suggestions?team_id=${teamId}`),
    updateNode: (id, data, teamId) => fetchApi(`/workflow/nodes/${id}?team_id=${teamId}`, { method: 'PUT', body: JSON.stringify(data) }),
    createNode: (data, teamId) => fetchApi(`/workflow/nodes?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(data) }),
    deleteNode: (id, teamId) => fetchApi(`/workflow/nodes/${id}?team_id=${teamId}`, { method: 'DELETE' }),
    createDependency: (data, teamId) => fetchApi(`/workflow/dependencies?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(data) }),
    deleteDependency: (id, teamId) => fetchApi(`/workflow/dependencies/${id}?team_id=${teamId}`, { method: 'DELETE' }),
};

export const healthApi = {
    getStats: (teamId) => fetchApi(`/health/stats?team_id=${teamId}`),
    getDepartments: (teamId) => fetchApi(`/health/departments?team_id=${teamId}`),
    getRoi: (teamId) => fetchApi(`/health/roi?team_id=${teamId}`),
    getBottleneckMap: (teamId) => fetchApi(`/health/bottleneck-map?team_id=${teamId}`),
    getAiInsight: (teamId) => fetchApi(`/health/ai-insight?team_id=${teamId}`),
};

export const riskApi = {
    getStats: (teamId) => fetchApi(`/risks/stats?team_id=${teamId}`),
    getTimeline: (teamId) => fetchApi(`/risks/timeline?team_id=${teamId}`),
    getHeatmap: (teamId) => fetchApi(`/risks/heatmap?team_id=${teamId}`),
    getScenarios: (teamId) => fetchApi(`/risks/scenarios?team_id=${teamId}`),
    getSuggestions: (teamId) => fetchApi(`/risks/suggestions?team_id=${teamId}`),
    runSimulation: (teamId, scenario = {}) => fetchApi(`/risks/simulate?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(scenario) }),
};

export const usersApi = {
    getAll: (teamId) => fetchApi(`/users?team_id=${teamId}`),
    getById: (id, teamId) => fetchApi(`/users/${id}?team_id=${teamId}`),
    update: (id, data, teamId) => fetchApi(`/users/${id}?team_id=${teamId}`, { method: 'PUT', body: JSON.stringify(data) }),
};

export const notificationsApi = {
    getAll: (teamId, includeDynamic = false) => fetchApi(`/notifications?team_id=${teamId}${includeDynamic ? '&include_dynamic=true' : ''}`),
    getUnreadCount: (teamId) => fetchApi(`/notifications/unread-count?team_id=${teamId}`),
    markAsRead: (id, teamId) => fetchApi(`/notifications/${id}/read?team_id=${teamId}`, { method: 'PATCH' }),
    markAllAsRead: (teamId) => fetchApi(`/notifications/mark-all-read?team_id=${teamId}`, { method: 'POST' }),
    create: (data, teamId) => fetchApi(`/notifications?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(data) }),
    delete: (id, teamId) => fetchApi(`/notifications/${id}?team_id=${teamId}`, { method: 'DELETE' }),
};

export const dashboardApi = {
    getSummary: (teamId) => fetchApi(`/dashboard/summary?team_id=${teamId}`),
};

export const searchApi = {
    search: (query, teamId, type = 'all') => fetchApi(`/search?team_id=${teamId}&q=${encodeURIComponent(query)}&type=${type}`),
};

export const activityApi = {
    getAll: (teamId, params) => {
        const base = { team_id: teamId, ...params };
        const qs = '?' + new URLSearchParams(base).toString();
        return fetchApi(`/activity${qs}`);
    },
    log: (data, teamId) => fetchApi(`/activity?team_id=${teamId}`, { method: 'POST', body: JSON.stringify(data) }),
    clear: (teamId) => fetchApi(`/activity?team_id=${teamId}`, { method: 'DELETE' }),
};

export const exportApi = {
    downloadDashboard: (teamId) => downloadFile(`/export/dashboard?team_id=${teamId}`, `teamai-rapor-${new Date().toISOString().slice(0, 10)}.txt`),
    downloadJSON: (teamId) => downloadFile(`/export/json?team_id=${teamId}`, `teamai-export-${new Date().toISOString().slice(0, 10)}.json`),
    downloadCSV: (teamId) => downloadFile(`/export/csv?team_id=${teamId}`, `teamai-tasks-${new Date().toISOString().slice(0, 10)}.csv`),
};
