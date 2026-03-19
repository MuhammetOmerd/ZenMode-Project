import axios from 'axios'

// Next.js rewrites proxy kullanıyoruz (/api/* -> backend:8000/api/*)
// Bu sayede CORS sorunu olmaz ve Docker içinden de çalışır
export const api = axios.create({
    baseURL: '/api',
    headers: {
        'Content-Type': 'application/json',
    },
})

// Add auth token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// Handle auth errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token')
            // Redirect is handled by AuthProvider
        }
        return Promise.reject(error)
    }
)

// ── Auth API ────────────────────────────────────────────────────────
export const authApi = {
    login: async (email: string, password: string) => {
        const formData = new FormData()
        formData.append('username', email)
        formData.append('password', password)
        const response = await api.post('/auth/login', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        return response.data
    },
    register: async (data: { email: string; password: string; full_name: string }) => {
        const response = await api.post('/auth/register', data)
        return response.data
    },
    me: async () => {
        const response = await api.get('/auth/me')
        return response.data
    },
    updateProfile: async (data: { full_name?: string; preferences?: Record<string, any> }) => {
        const response = await api.put('/auth/me/profile', data)
        return response.data
    },
    updatePassword: async (data: { current_password: string; new_password: string }) => {
        const response = await api.put('/auth/me/password', data)
        return response.data
    },
}

// ── Tasks API ───────────────────────────────────────────────────────
export const tasksApi = {
    list: async (params?: {
        column_id?: string
        priority?: string
        search?: string
        assignee?: string
        sort_by?: string
        sort_order?: string
        page?: number
        limit?: number
    }) => {
        const response = await api.get('/tasks', { params })
        return response.data
    },
    getById: async (taskId: string) => {
        const response = await api.get(`/tasks/${taskId}`)
        return response.data
    },
    create: async (data: {
        id?: string
        title: string
        column_id?: string
        points?: number
        priority?: string
        tags?: string[]
        assignee_avatar?: string
    }) => {
        const response = await api.post('/tasks', data)
        return response.data
    },
    update: async (taskId: string, data: {
        title?: string
        column_id?: string
        points?: number
        tags?: string[]
        assignee_avatar?: string
        comments_count?: number
        attachments_count?: number
        ai_suggestion?: string
        ai_warning?: string
        progress?: number
        priority?: string
    }) => {
        const response = await api.put(`/tasks/${taskId}`, data)
        return response.data
    },
    move: async (taskId: string, column_id: string) => {
        const response = await api.patch(`/tasks/${taskId}/move`, { column_id })
        return response.data
    },
    delete: async (taskId: string) => {
        const response = await api.delete(`/tasks/${taskId}`)
        return response.data
    },
    stats: async () => {
        const response = await api.get('/tasks/stats')
        return response.data
    },
    batch: async (data: {
        action: 'move' | 'delete' | 'update_priority'
        task_ids: string[]
        column_id?: string
        priority?: string
    }) => {
        const response = await api.post('/tasks/batch', data)
        return response.data
    },
}

// ── Columns API ─────────────────────────────────────────────────────
export const columnsApi = {
    list: async () => {
        const response = await api.get('/columns')
        return response.data
    },
}

// ── Dashboard API ───────────────────────────────────────────────────
export const dashboardApi = {
    summary: async () => {
        const response = await api.get('/dashboard/summary')
        return response.data
    },
}

// ── Notifications API ───────────────────────────────────────────────
export const notificationsApi = {
    list: async (includeDynamic?: boolean) => {
        const response = await api.get('/notifications', {
            params: includeDynamic ? { include_dynamic: 'true' } : undefined,
        })
        return response.data
    },
    create: async (data: { message: string; type?: string }) => {
        const response = await api.post('/notifications', data)
        return response.data
    },
    unreadCount: async () => {
        const response = await api.get('/notifications/unread-count')
        return response.data
    },
    markAsRead: async (notifId: string) => {
        const response = await api.patch(`/notifications/${notifId}/read`)
        return response.data
    },
    markAllRead: async () => {
        const response = await api.patch('/notifications/read-all')
        return response.data
    },
    deleteRead: async () => {
        const response = await api.delete('/notifications/read')
        return response.data
    },
    delete: async (notifId: string) => {
        const response = await api.delete(`/notifications/${notifId}`)
        return response.data
    },
}

// ── Workflow API ────────────────────────────────────────────────────
export const workflowApi = {
    listNodes: async () => {
        const response = await api.get('/workflow/nodes')
        return response.data
    },
    createNode: async (data: {
        id: string
        name: string
        phase?: number
        phase_label?: string
        team?: string
        progress?: number
        status?: string
        position_x?: number
        position_y?: number
        note?: string
    }) => {
        const response = await api.post('/workflow/nodes', data)
        return response.data
    },
    updateNode: async (nodeId: string, data: {
        name?: string
        phase?: number
        phase_label?: string
        team?: string
        progress?: number
        status?: string
        position_x?: number
        position_y?: number
        note?: string
    }) => {
        const response = await api.put(`/workflow/nodes/${nodeId}`, data)
        return response.data
    },
    deleteNode: async (nodeId: string) => {
        const response = await api.delete(`/workflow/nodes/${nodeId}`)
        return response.data
    },
    listDependencies: async () => {
        const response = await api.get('/workflow/dependencies')
        return response.data
    },
    createDependency: async (data: {
        from_node_id: string
        to_node_id: string
        stroke_color?: string
        is_dashed?: boolean
        path_data?: string
    }) => {
        const response = await api.post('/workflow/dependencies', data)
        return response.data
    },
    deleteDependency: async (depId: string) => {
        const response = await api.delete(`/workflow/dependencies/${depId}`)
        return response.data
    },
    listBottlenecks: async () => {
        const response = await api.get('/workflow/bottlenecks')
        return response.data
    },
    stats: async () => {
        const response = await api.get('/workflow/stats')
        return response.data
    },
    velocity: async () => {
        const response = await api.get('/workflow/velocity')
        return response.data
    },
    aiInsights: async () => {
        const response = await api.get('/workflow/ai-insights')
        return response.data
    },
    aiSuggestions: async () => {
        const response = await api.get('/workflow/ai-suggestions')
        return response.data
    },
}

// ── Risk API ────────────────────────────────────────────────────────
export const riskApi = {
    stats: async () => {
        const response = await api.get('/risk/stats')
        return response.data
    },
    timeline: async () => {
        const response = await api.get('/risk/timeline')
        return response.data
    },
    heatmap: async () => {
        const response = await api.get('/risk/heatmap')
        return response.data
    },
    scenarios: async () => {
        const response = await api.get('/risk/scenarios')
        return response.data
    },
    suggestions: async () => {
        const response = await api.get('/risk/suggestions')
        return response.data
    },
    createScenario: async (data: {
        type: 'optimistic' | 'realistic' | 'pessimistic'
        name: string
        estimated_end?: string
        cost_diff?: string
        confidence?: number
        is_active?: boolean
        dot_color?: string
    }) => {
        const response = await api.post('/risk/scenarios', data)
        return response.data
    },
    updateScenario: async (scenarioId: string, data: {
        type?: string
        name?: string
        estimated_end?: string
        cost_diff?: string
        confidence?: number
        is_active?: boolean
        dot_color?: string
    }) => {
        const response = await api.put(`/risk/scenarios/${scenarioId}`, data)
        return response.data
    },
    deleteScenario: async (scenarioId: string) => {
        const response = await api.delete(`/risk/scenarios/${scenarioId}`)
        return response.data
    },
    simulate: async () => {
        const response = await api.post('/risk/simulate')
        return response.data
    },
}

// ── Users API ───────────────────────────────────────────────────────
export const usersApi = {
    list: async () => {
        const response = await api.get('/users')
        return response.data
    },
    getById: async (userId: string) => {
        const response = await api.get(`/users/${userId}`)
        return response.data
    },
    create: async (data: {
        name: string
        avatar_url?: string
        role?: string
        workload?: number
        workload_status?: string
        workload_color?: string
    }) => {
        const response = await api.post('/users', data)
        return response.data
    },
    update: async (userId: string, data: {
        name?: string
        avatar_url?: string
        role?: string
        workload?: number
        workload_status?: string
        workload_color?: string
    }) => {
        const response = await api.put(`/users/${userId}`, data)
        return response.data
    },
    delete: async (userId: string) => {
        const response = await api.delete(`/users/${userId}`)
        return response.data
    },
}

// ── Activity API ────────────────────────────────────────────────────
export const activityApi = {
    list: async (params?: { limit?: number; offset?: number; type?: string }) => {
        const response = await api.get('/activity', { params })
        return response.data
    },
    log: async (data: {
        action: string
        type?: string
        entity_id?: string
        entity_name?: string
        details?: string
    }) => {
        const response = await api.post('/activity', data)
        return response.data
    },
    clear: async () => {
        const response = await api.delete('/activity')
        return response.data
    },
}

// ── Search API ──────────────────────────────────────────────────────
export const searchApi = {
    global: async (q: string, type?: 'all' | 'tasks' | 'pages' | 'users') => {
        const response = await api.get('/search', { params: { q, type } })
        return response.data
    },
}

// ── AI API ──────────────────────────────────────────────────────────
export const aiApi = {
    chat: async (message: string) => {
        const response = await api.post('/ai/chat', { message })
        return response.data
    },
    analyze: async (type?: 'risk' | 'workflow' | 'health' | 'workload' | 'general') => {
        const response = await api.post('/ai/analyze', { type })
        return response.data
    },
}

// ── Daily Reports API ───────────────────────────────────────────────
export const dailyReportsApi = {
    list: async (params?: { team_id?: string; start_date?: string; end_date?: string }) => {
        const response = await api.get('/daily-reports', { params })
        return response.data
    },
    submit: async (data: any) => {
        const response = await api.post('/daily-reports', data)
        return response.data
    },
    getById: async (reportId: string) => {
        const response = await api.get(`/daily-reports/${reportId}`)
        return response.data
    },
    validate: async (reportId: string) => {
        const response = await api.post(`/daily-reports/${reportId}/validate`)
        return response.data
    },
}

// ── Profiles API ────────────────────────────────────────────────────
export const profilesApi = {
    // Option B — Basic Profile
    list: async (teamId: string) => {
        const response = await api.get('/profiles', { params: { team_id: teamId } })
        return response.data
    },
    getById: async (userId: string, teamId?: string) => {
        const response = await api.get(`/profiles/${userId}`, { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
    analyze: async (userId: string, teamId?: string) => {
        const response = await api.post(`/profiles/${userId}/analyze`, null, { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
    updateNotes: async (userId: string, teamId: string, notes: { content?: string; tags?: string[]; rating?: number }) => {
        const response = await api.put(`/profiles/${userId}/notes`, notes, { params: { team_id: teamId } })
        return response.data
    },

    // Option C — Rankings, Contribution Grid, Comparison, Leader Dashboard
    ranking: async (teamId: string) => {
        const response = await api.get('/profiles/ranking', { params: { team_id: teamId } })
        return response.data
    },
    leaderDashboard: async (teamId: string) => {
        const response = await api.get('/profiles/leader-dashboard', { params: { team_id: teamId } })
        return response.data
    },
    contributionGrid: async (userId: string, teamId?: string, year?: number) => {
        const response = await api.get(`/profiles/${userId}/contribution-grid`, { params: { team_id: teamId, year } })
        return response.data
    },
    comparison: async (userId: string, teamId: string) => {
        const response = await api.get(`/profiles/${userId}/comparison`, { params: { team_id: teamId } })
        return response.data
    },

    // Option D — Recommendation Engine, Workload Balance, Prediction
    workload: async (teamId: string) => {
        const response = await api.get('/profiles/workload', { params: { team_id: teamId } })
        return response.data
    },
    recommendAssignee: async (teamId: string, taskData: { title?: string; difficulty_level?: number; priority?: string }) => {
        const response = await api.post('/profiles/recommend-assignee', taskData, { params: { team_id: teamId } })
        return response.data
    },
    predict: async (userId: string, teamId: string, taskData: { difficulty_level?: number; title?: string }) => {
        const response = await api.post(`/profiles/${userId}/predict`, taskData, { params: { team_id: teamId } })
        return response.data
    },
}

// ── Teams API ───────────────────────────────────────────────────────
export const teamsApi = {
    list: async () => {
        const response = await api.get('/teams')
        return response.data
    },
    create: async (data: any) => {
        const response = await api.post('/teams', data)
        return response.data
    },
    getTeam: async (teamId: string) => {
        const response = await api.get(`/teams/${teamId}`)
        return response.data
    },
    getMembers: async (teamId: string) => {
        const response = await api.get(`/teams/${teamId}/members`)
        return response.data
    },
    addMember: async (teamId: string, data: { email: string; role: string }) => {
        const response = await api.post(`/teams/${teamId}/members`, data)
        return response.data
    },
    removeMember: async (teamId: string, userId: string) => {
        await api.delete(`/teams/${teamId}/members/${userId}`)
    },
    changeMemberRole: async (teamId: string, userId: string, role: string) => {
        const response = await api.patch(`/teams/${teamId}/members/${userId}/role`, { role })
        return response.data
    },
}

// ── Rewards API ─────────────────────────────────────────────────────
export const rewardsApi = {
    list: async (teamId?: string) => {
        const response = await api.get('/rewards', { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
    leaderboard: async (teamId: string, period?: string) => {
        const response = await api.get('/rewards/leaderboard', { params: { team_id: teamId, period: period || 'all' } })
        return response.data
    },
    badges: async () => {
        const response = await api.get('/rewards/badges')
        return response.data
    },
    myRewards: async () => {
        const response = await api.get('/rewards/my-rewards')
        return response.data
    },
    award: async (data: { user_id: string; team_id: string; badge_type: string; reason?: string }) => {
        const response = await api.post('/rewards/award', data)
        return response.data
    },
}

// -- Health API (health.py)
export const healthApi = {
    stats: async () => {
        const response = await api.get('/health/stats')
        return response.data
    },
    departments: async () => {
        const response = await api.get('/health/departments')
        return response.data
    },
    roi: async () => {
        const response = await api.get('/health/roi')
        return response.data
    },
    bottleneckMap: async () => {
        const response = await api.get('/health/bottleneck-map')
        return response.data
    },
    aiInsight: async () => {
        const response = await api.get('/health/ai-insight')
        return response.data
    },
    createDepartment: async (data: Record<string, unknown>) => {
        const response = await api.post('/health/departments', data)
        return response.data
    },
    updateDepartment: async (deptId: string, data: Record<string, unknown>) => {
        const response = await api.put(`/health/departments/${deptId}`, data)
        return response.data
    },
    deleteDepartment: async (deptId: string) => {
        const response = await api.delete(`/health/departments/${deptId}`)
        return response.data
    },
}

// -- Export API (export.py)
export const exportApi = {
    dashboard: async () => {
        const response = await api.get('/export/dashboard', { responseType: 'text' })
        return response.data
    },
    json: async () => {
        const response = await api.get('/export/json')
        return response.data
    },
    csv: async () => {
        const response = await api.get('/export/csv', { responseType: 'text' })
        return response.data
    },
}

// ── Skill Tree API ─────────────────────────────────────────────
export const skillTreeApi = {
    categories: async () => {
        const response = await api.get('/skill-tree/categories')
        return response.data
    },
    thresholds: async () => {
        const response = await api.get('/skill-tree/thresholds')
        return response.data
    },
    getUserSkills: async (userId: string) => {
        const response = await api.get(`/skill-tree/user/${userId}`)
        return response.data
    },
    getTeamMatrix: async (teamId?: string) => {
        const response = await api.get('/skill-tree/team-matrix', { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
    create: async (data: { user_id: string; skill_name: string; category: string; level?: number; xp?: number }) => {
        const response = await api.post('/skill-tree', data)
        return response.data
    },
    update: async (skillId: string, data: { skill_name?: string; category?: string; level?: number; xp?: number }) => {
        const response = await api.put(`/skill-tree/${skillId}`, data)
        return response.data
    },
    delete: async (skillId: string) => {
        const response = await api.delete(`/skill-tree/${skillId}`)
        return response.data
    },
    gainXP: async (data: { user_id: string; skill_name: string; xp_amount: number }) => {
        const response = await api.post('/skill-tree/gain-xp', data)
        return response.data
    },
    aiGaps: async (userId: string) => {
        const response = await api.get(`/skill-tree/ai-gaps/${userId}`)
        return response.data
    },
}

// ── Time Tracking API ──────────────────────────────────────────
export const timeTrackingApi = {
    start: async (data: { user_id: string; task_id: string; task_title?: string }) => {
        const response = await api.post('/time-tracking/start', data)
        return response.data
    },
    stop: async (data: { user_id: string; task_id: string; notes?: string }) => {
        const response = await api.post('/time-tracking/stop', data)
        return response.data
    },
    getActive: async (userId: string) => {
        const response = await api.get(`/time-tracking/active/${userId}`)
        return response.data
    },
    addManual: async (data: { user_id: string; task_id: string; task_title?: string; duration_minutes: number; date?: string; notes?: string }) => {
        const response = await api.post('/time-tracking/manual', data)
        return response.data
    },
    getUserEntries: async (userId: string, days?: number) => {
        const response = await api.get(`/time-tracking/user/${userId}`, { params: days ? { days } : undefined })
        return response.data
    },
    weeklyReport: async (userId: string) => {
        const response = await api.get(`/time-tracking/weekly-report/${userId}`)
        return response.data
    },
    delete: async (entryId: string) => {
        const response = await api.delete(`/time-tracking/${entryId}`)
        return response.data
    },
}

// ── Sprint Planning API ────────────────────────────────────────
export const sprintsApi = {
    list: async (teamId?: string) => {
        const response = await api.get('/sprints', { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
    getById: async (sprintId: string) => {
        const response = await api.get(`/sprints/${sprintId}`)
        return response.data
    },
    create: async (data: { name: string; goal?: string; start_date: string; end_date: string; team_id?: string }) => {
        const response = await api.post('/sprints', data)
        return response.data
    },
    update: async (sprintId: string, data: { name?: string; goal?: string; start_date?: string; end_date?: string; status?: string }) => {
        const response = await api.put(`/sprints/${sprintId}`, data)
        return response.data
    },
    delete: async (sprintId: string) => {
        const response = await api.delete(`/sprints/${sprintId}`)
        return response.data
    },
    backlogItems: async (sprintId?: number, column?: string) => {
        const response = await api.get('/sprints/backlog/items', { params: { sprint_id: sprintId, column } })
        return response.data
    },
    createBacklogItem: async (data: { title: string; description?: string; story_points?: number; priority?: string; sprint_id?: number; assignee_id?: string; labels?: string[]; column?: string }) => {
        const response = await api.post('/sprints/backlog/items', data)
        return response.data
    },
    updateBacklogItem: async (itemId: string, data: Record<string, unknown>) => {
        const response = await api.put(`/sprints/backlog/items/${itemId}`, data)
        return response.data
    },
    deleteBacklogItem: async (itemId: string) => {
        const response = await api.delete(`/sprints/backlog/items/${itemId}`)
        return response.data
    },
    moveBacklogItem: async (itemId: string, column: string) => {
        const response = await api.patch(`/sprints/backlog/items/${itemId}/move`, null, { params: { column } })
        return response.data
    },
    estimate: async (title: string, description?: string) => {
        const response = await api.post('/sprints/estimate', null, { params: { title, description } })
        return response.data
    },
    velocity: async (teamId?: string) => {
        const response = await api.get('/sprints/velocity', { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
}

// ── Mood / Wellbeing API ───────────────────────────────────────
export const moodApi = {
    labels: async () => {
        const response = await api.get('/mood/labels')
        return response.data
    },
    submit: async (data: { user_id: string; score: number; note?: string; energy_level?: number; stress_level?: number }) => {
        const response = await api.post('/mood', data)
        return response.data
    },
    getToday: async (userId: string) => {
        const response = await api.get(`/mood/today/${userId}`)
        return response.data
    },
    getUserHistory: async (userId: string, days?: number) => {
        const response = await api.get(`/mood/user/${userId}`, { params: days ? { days } : undefined })
        return response.data
    },
    teamTrend: async (days?: number) => {
        const response = await api.get('/mood/team-trend', { params: days ? { days } : undefined })
        return response.data
    },
    healthIntegration: async () => {
        const response = await api.get('/mood/health-integration')
        return response.data
    },
}

// -- Daily Logs API (daily_logs.py - Muhammet Omer tarafından eklendi)
export const dailyLogsApi = {
    list: async (targetDate: string) => {
        const response = await api.get('/daily-logs', { params: { target_date: targetDate } })
        return response.data
    },
    create: async (data: Record<string, unknown>) => {
        const response = await api.post('/daily-logs', data)
        return response.data
    },
    update: async (logId: string, data: Record<string, unknown>) => {
        const response = await api.put(`/daily-logs/${logId}`, data)
        return response.data
    },
    delete: async (logId: string) => {
        const response = await api.delete(`/daily-logs/${logId}`)
        return response.data
    },
}
