import axios from 'axios'
import { useToastStore } from '@/stores/toast-store'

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
    // If a tokenOverride was already set on the request (e.g. authApi.me(token)),
    // don't overwrite it with the localStorage token.
    if (config.headers.Authorization) {
        return config
    }
    const token = localStorage.getItem('token')
    // Defensive check: token should not be null, 'null', or 'undefined'
    if (token && token !== 'null' && token !== 'undefined') {
        config.headers.Authorization = `Bearer ${token}`
    } else {
        // If we have a malformed token, ensure it's not sent
        delete config.headers.Authorization
    }
    return config
})

// Handle API errors globally
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const { showToast } = useToastStore.getState()
        const status = error.response?.status

        if (status === 401) {
            localStorage.removeItem('token')
            // Redirect is handled by AuthProvider
        } else if (status === 403) {
            showToast('Bu işlem için yetkiniz yok.', 'error')
        } else if (status === 404) {
            // 404s are usually handled per-page, skip global toast
        } else if (status >= 500) {
            showToast('Sunucu hatası oluştu. Lütfen tekrar dene.', 'error')
        } else if (!error.response) {
            showToast('Bağlantı hatası. Backend çalışıyor mu?', 'error')
        }

        return Promise.reject(error)
    }
)

// ── Auth API ────────────────────────────────────────────────────────
export const authApi = {
    login: async (email: string, password: string): Promise<AuthToken> => {
        const formData = new FormData()
        formData.append('username', email)
        formData.append('password', password)
        const response = await api.post<AuthToken>('/auth/login', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        return response.data
    },
    register: async (data: { email: string; password: string; full_name: string }): Promise<CurrentUser> => {
        const response = await api.post<CurrentUser>('/auth/register', data)
        return response.data
    },
    me: async (tokenOverride?: string): Promise<CurrentUser> => {
        // tokenOverride lets the login flow call /me immediately after receiving the
        // token without a prior localStorage write — eliminates the double-write (#18).
        const headers = tokenOverride ? { Authorization: `Bearer ${tokenOverride}` } : undefined
        const response = await api.get<CurrentUser>('/auth/me', { headers })
        return response.data
    },
    updateProfile: async (data: { full_name?: string; preferences?: Record<string, unknown> }): Promise<CurrentUser> => {
        const response = await api.put<CurrentUser>('/auth/me/profile', data)
        return response.data
    },
    updatePassword: async (data: { current_password: string; new_password: string }): Promise<{ message: string }> => {
        const response = await api.put<{ message: string }>('/auth/me/password', data)
        return response.data
    },
}

// ── Tasks API ───────────────────────────────────────────────────────
export const tasksApi = {
    list: async (teamId: string, params?: {
        column_id?: string
        priority?: string
        search?: string
        sort_by?: string
        sort_order?: string
        page?: number
        limit?: number
    }): Promise<Task[]> => {
        const response = await api.get<Task[]>('/tasks', { params: { team_id: teamId, ...params } })
        return response.data
    },
    getById: async (taskId: string, teamId: string): Promise<Task> => {
        const response = await api.get<Task>(`/tasks/${taskId}`, { params: { team_id: teamId } })
        return response.data
    },
    create: async (data: {
        title: string
        description?: string
        column_id?: string
        points?: number
        priority?: string
        tags?: string[]
        assignee_avatar?: string
    }, teamId: string): Promise<Task> => {
        const response = await api.post<Task>(`/tasks?team_id=${teamId}`, data)
        return response.data
    },
    update: async (taskId: string, data: {
        title?: string
        description?: string
        column_id?: string
        points?: number
        tags?: string[]
        assignee_avatar?: string
        progress?: number
        priority?: string
    }, teamId: string): Promise<Task> => {
        const response = await api.put<Task>(`/tasks/${taskId}?team_id=${teamId}`, data)
        return response.data
    },
    move: async (taskId: string, column_id: string, teamId: string): Promise<Task> => {
        const response = await api.patch<Task>(`/tasks/${taskId}/move?team_id=${teamId}`, { column_id })
        return response.data
    },
    delete: async (taskId: string, teamId: string): Promise<void> => {
        await api.delete(`/tasks/${taskId}?team_id=${teamId}`)
    },
    stats: async (teamId: string): Promise<TaskStats> => {
        const response = await api.get<TaskStats>('/tasks/stats', { params: { team_id: teamId } })
        return response.data
    },
    batch: async (data: {
        action: 'move' | 'delete' | 'update_priority'
        task_ids: string[]
        column_id?: string
        priority?: string
    }, teamId: string): Promise<{ updated: number }> => {
        const response = await api.post<{ updated: number }>(`/tasks/batch?team_id=${teamId}`, data)
        return response.data
    },
}

// ── Columns API ─────────────────────────────────────────────────────
export const columnsApi = {
    list: async (teamId: string): Promise<Column[]> => {
        const response = await api.get<Column[]>('/columns', { params: { team_id: teamId } })
        return response.data
    },
    create: async (data: { title: string; position?: number }, teamId: string): Promise<Column> => {
        const response = await api.post<Column>(`/columns?team_id=${teamId}`, data)
        return response.data
    },
    update: async (colId: string, data: { title?: string; position?: number }, teamId: string): Promise<Column> => {
        const response = await api.put<Column>(`/columns/${colId}?team_id=${teamId}`, data)
        return response.data
    },
    delete: async (colId: string, teamId: string): Promise<void> => {
        await api.delete(`/columns/${colId}?team_id=${teamId}`)
    },
}

// ── Core API Response Types ──────────────────────────────────────────

/** JWT token returned by POST /auth/login */
export interface AuthToken {
    access_token: string
    token_type: string
}

/** Authenticated user returned by GET /auth/me */
export interface CurrentUser {
    id: string
    email: string
    full_name: string
    is_active: boolean
    is_superuser?: boolean
    preferences: Record<string, unknown> | null
    created_at: string
}

/** Kanban task returned by GET /tasks and related endpoints */
export interface Task {
    id: string
    title: string
    description: string | null
    column_id: string | null
    points: number
    tags: string[]
    priority: 'low' | 'medium' | 'high' | 'urgent'
    progress: number | null
    assignee_avatar: string | null
    assignee_name: string | null
    team_id: string
    status?: string
    due_date?: string | null
    completed_at?: string | null
    created_at: string
    updated_at: string
    comments_count?: number
    attachments_count?: number
    ai_suggestion?: string | null
    ai_warning?: string | null
}

/** Kanban column returned by GET /columns */
export interface Column {
    id: string
    title: string
    position: number
    team_id: string
    created_at: string
    updated_at: string
}

/** Activity log entry returned by GET /activity */
export interface ActivityLogEntry {
    id: string
    action: string
    label: string
    emoji: string
    category: string
    entity_type: string | null
    entity_id: string | null
    metadata: Record<string, unknown> | null
    user_id: string | null
    user_name: string | null
    team_id: string
    created_at: string
}

/** Team returned by GET /teams */
export interface Team {
    id: string
    name: string
    description: string | null
    industry: string | null
    owner_id: string
    created_at: string
    updated_at: string
}

/** Team member returned by GET /teams/:id/members */
export interface TeamMember {
    id: string
    user_id: string
    team_id: string
    role: 'owner' | 'admin' | 'member'
    created_at: string
    full_name: string | null
    email: string | null
}

/** Team detail with member list (GET /teams/:id) */
export interface TeamDetail extends Team {
    member_count: number
    members: TeamMember[]
}

/** Notification returned by GET /notifications */
export interface Notification {
    id: string
    message: string
    type: string
    is_read: number
    user_id: string | null
    team_id: string
    created_at: string
}

/** Workload entry returned by GET /profiles/workload — used in team member views */
export interface WorkloadEntry {
    user_id: string
    workload_status: string
    active_tasks: number
    completed_this_week: number
    overdue_tasks: number
}

/** Sprint returned by GET /sprints */
export interface Sprint {
    id: string
    team_id: string | null
    name: string
    goal: string | null
    start_date: string
    end_date: string
    status: 'planning' | 'active' | 'completed'
    created_at: string
    updated_at: string
}

/** Task stats returned by GET /tasks/stats */
export interface TaskStats {
    total: number
    by_column: Record<string, number>
    by_priority: Record<string, number>
    completed: number
}

// ── Dashboard Interfaces ─────────────────────────────────────────────
export interface MyDayTask {
  id: string
  title: string
  priority: string | null
  column_title: string
}

export interface MyDayData {
  tasks: {
    mine: MyDayTask[]
    total: number
    completed: number
  }
  mood: {
    today: number | null
    today_emoji: string | null
    week: (number | null)[]
  }
  time: {
    today_minutes: number
    week_minutes?: number[]
    active_entry: {
      task_id: string
      task_title: string
      start_time: string
    } | null
  }
  xp: {
    total_points: number
    level: number
    today_points: number
    next_level_points: number
    badges_count: number
  }
  sprint: {
    name: string
    total_items: number
    completed_items: number
    days_left: number
  } | null
}

// ── Dashboard API ───────────────────────────────────────────────────
export const dashboardApi = {
    summary: async (teamId: string) => {
        const response = await api.get('/dashboard/summary', { params: { team_id: teamId } })
        return response.data
    },
    statsUpsert: async (teamId: string, key: string, value: unknown) => {
        const response = await api.post(`/dashboard/stats/upsert?team_id=${teamId}`, { key, value })
        return response.data
    },
    myDay: async (teamId: string): Promise<MyDayData> => {
        const response = await api.get(`/dashboard/my-day?team_id=${teamId}`)
        return response.data as MyDayData
    },
}

// ── Notifications API ───────────────────────────────────────────────
export const notificationsApi = {
    list: async (teamId: string, unreadOnly?: boolean): Promise<Notification[]> => {
        const response = await api.get<Notification[]>('/notifications', {
            params: { team_id: teamId, ...(unreadOnly ? { unread_only: true } : {}) },
        })
        return response.data
    },
    create: async (data: { message: string; type?: string; user_id?: string }, teamId: string): Promise<Notification> => {
        const response = await api.post<Notification>(`/notifications?team_id=${teamId}`, data)
        return response.data
    },
    unreadCount: async (teamId: string): Promise<{ count: number }> => {
        const response = await api.get<{ count: number }>('/notifications/unread-count', { params: { team_id: teamId } })
        return response.data
    },
    markAsRead: async (notifId: string, teamId: string): Promise<Notification> => {
        const response = await api.patch<Notification>(`/notifications/${notifId}/read?team_id=${teamId}`)
        return response.data
    },
    markAllRead: async (teamId: string): Promise<{ updated: number }> => {
        const response = await api.post<{ updated: number }>(`/notifications/mark-all-read?team_id=${teamId}`)
        return response.data
    },
    delete: async (notifId: string, teamId: string): Promise<void> => {
        await api.delete(`/notifications/${notifId}?team_id=${teamId}`)
    },
    deleteRead: async (teamId: string): Promise<void> => {
        await api.delete(`/notifications/read/all?team_id=${teamId}`)
    },
}

// ── Workflow API ────────────────────────────────────────────────────
export const workflowApi = {
    listNodes: async (teamId: string) => {
        const response = await api.get('/workflow/nodes', { params: { team_id: teamId } })
        return response.data
    },
    createNode: async (data: {
        name: string
        department_name?: string
        progress?: number
        status?: string
        x?: number
        y?: number
    }, teamId: string) => {
        const response = await api.post(`/workflow/nodes?team_id=${teamId}`, data)
        return response.data
    },
    updateNode: async (nodeId: string, data: {
        name?: string
        department_name?: string
        progress?: number
        status?: string
        x?: number
        y?: number
    }, teamId: string) => {
        const response = await api.put(`/workflow/nodes/${nodeId}?team_id=${teamId}`, data)
        return response.data
    },
    deleteNode: async (nodeId: string, teamId: string) => {
        const response = await api.delete(`/workflow/nodes/${nodeId}?team_id=${teamId}`)
        return response.data
    },
    listDependencies: async (teamId: string) => {
        const response = await api.get('/workflow/dependencies', { params: { team_id: teamId } })
        return response.data
    },
    createDependency: async (data: {
        source_id: string
        target_id: string
    }, teamId: string) => {
        const response = await api.post(`/workflow/dependencies?team_id=${teamId}`, data)
        return response.data
    },
    deleteDependency: async (depId: string, teamId: string) => {
        const response = await api.delete(`/workflow/dependencies/${depId}?team_id=${teamId}`)
        return response.data
    },
    listBottlenecks: async (teamId: string) => {
        const response = await api.get('/workflow/bottlenecks', { params: { team_id: teamId } })
        return response.data
    },
}

// ── Risk API ────────────────────────────────────────────────────────
export const riskApi = {
    // Existing AI-powered risk analysis endpoints (risks.py)
    list: async (teamId: string) => {
        const response = await api.get('/risks/', { params: { team_id: teamId } })
        return response.data
    },
    analyze: async (teamId: string) => {
        const response = await api.post('/risks/analyze', null, { params: { team_id: teamId } })
        return response.data
    },
    criticalPath: async (teamId: string) => {
        const response = await api.get('/risks/critical-path', { params: { team_id: teamId } })
        return response.data
    },
    simulate: async (teamId: string, scenario: Record<string, unknown>) => {
        const response = await api.post('/risks/simulate', scenario, { params: { team_id: teamId } })
        return response.data
    },
    // PostgreSQL-backed scenario endpoints (appended to risks.py)
    scenarios: async (teamId: string) => {
        const response = await api.get('/risks/scenarios', { params: { team_id: teamId } })
        return response.data
    },
    upsertScenario: async (teamId: string, data: { scenario_type: string; data: Record<string, unknown> }) => {
        const response = await api.post(`/risks/scenarios?team_id=${teamId}`, data)
        return response.data
    },
    velocity: async (teamId: string) => {
        const response = await api.get('/risks/velocity', { params: { team_id: teamId } })
        return response.data
    },
}

// ── Users API ───────────────────────────────────────────────────────
export const usersApi = {
    list: async (teamId: string) => {
        const response = await api.get('/users', { params: { team_id: teamId } })
        return response.data
    },
    getById: async (userId: string, teamId: string) => {
        const response = await api.get(`/users/${userId}`, { params: { team_id: teamId } })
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
    list: async (teamId: string, params?: { limit?: number; skip?: number }): Promise<ActivityLogEntry[]> => {
        const response = await api.get<ActivityLogEntry[]>('/activity', { params: { team_id: teamId, ...params } })
        return response.data
    },
    log: async (data: {
        action: string
        entity_type?: string
        entity_id?: string
        metadata?: Record<string, unknown>
    }, teamId: string): Promise<ActivityLogEntry> => {
        const response = await api.post<ActivityLogEntry>(`/activity?team_id=${teamId}`, data)
        return response.data
    },
}

// ── Search API ──────────────────────────────────────────────────────
export const searchApi = {
    global: async (q: string, teamId: string, type?: 'all' | 'tasks' | 'pages' | 'users') => {
        const response = await api.get('/search', { params: { q, team_id: teamId, type } })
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
    submit: async (data: {
        team_id: string
        report_date: string
        summary?: string
        tasks_completed?: Record<string, unknown>
    }) => {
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
    list: async (): Promise<Team[]> => {
        const response = await api.get<Team[]>('/teams')
        return response.data
    },
    create: async (data: { name: string; description?: string; industry?: string }): Promise<Team> => {
        const response = await api.post<Team>('/teams', data)
        return response.data
    },
    getTeam: async (teamId: string): Promise<TeamDetail> => {
        const response = await api.get<TeamDetail>(`/teams/${teamId}`)
        return response.data
    },
    getMembers: async (teamId: string): Promise<TeamMember[]> => {
        const response = await api.get<TeamMember[]>(`/teams/${teamId}/members`)
        return response.data
    },
    addMember: async (teamId: string, data: { email: string; role: string }): Promise<TeamMember> => {
        const response = await api.post<TeamMember>(`/teams/${teamId}/members`, data)
        return response.data
    },
    getNonMembers: async (teamId: string): Promise<{ id: string; full_name: string; email: string }[]> => {
        const response = await api.get<{ id: string; full_name: string; email: string }[]>(`/teams/${teamId}/non-members`)
        return response.data
    },
    removeMember: async (teamId: string, userId: string): Promise<void> => {
        await api.delete(`/teams/${teamId}/members/${userId}`)
    },
    changeMemberRole: async (teamId: string, userId: string, role: string): Promise<TeamMember> => {
        const response = await api.patch<TeamMember>(`/teams/${teamId}/members/${userId}/role`, { role })
        return response.data
    },
    update: async (teamId: string, data: { name?: string; description?: string; industry?: string }): Promise<Team> => {
        const response = await api.patch<Team>(`/teams/${teamId}`, data)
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
    stats: async (teamId: string) => {
        const response = await api.get('/health/stats', { params: { team_id: teamId } })
        return response.data
    },
    departments: async (teamId: string) => {
        const response = await api.get('/health/departments', { params: { team_id: teamId } })
        return response.data
    },
    roi: async (teamId: string) => {
        const response = await api.get('/health/roi', { params: { team_id: teamId } })
        return response.data
    },
    bottleneckMap: async (teamId: string) => {
        const response = await api.get('/health/bottleneck-map', { params: { team_id: teamId } })
        return response.data
    },
    aiInsight: async (teamId: string) => {
        const response = await api.get('/health/ai-insight', { params: { team_id: teamId } })
        return response.data
    },
    createDepartment: async (teamId: string, data: Record<string, unknown>) => {
        const response = await api.post(`/health/departments?team_id=${teamId}`, data)
        return response.data
    },
    updateDepartment: async (teamId: string, deptId: string, data: Record<string, unknown>) => {
        const response = await api.put(`/health/departments/${deptId}?team_id=${teamId}`, data)
        return response.data
    },
    deleteDepartment: async (teamId: string, deptId: string) => {
        const response = await api.delete(`/health/departments/${deptId}?team_id=${teamId}`)
        return response.data
    },
}

// -- Export API (export.py)
export const exportApi = {
    dashboard: async (teamId: string) => {
        const response = await api.get('/export/dashboard', { params: { team_id: teamId }, responseType: 'text' })
        return response.data
    },
    json: async (teamId: string) => {
        const response = await api.get('/export/json', { params: { team_id: teamId } })
        return response.data
    },
    csv: async (teamId: string) => {
        const response = await api.get('/export/csv', { params: { team_id: teamId }, responseType: 'text' })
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
    getUserSkills: async (userId: string, teamId: string) => {
        const response = await api.get(`/skill-tree/user/${userId}`, { params: { team_id: teamId } })
        return response.data
    },
    getTeamMatrix: async (teamId?: string) => {
        const response = await api.get('/skill-tree/team-matrix', { params: teamId ? { team_id: teamId } : undefined })
        return response.data
    },
    create: async (data: { user_id: string; skill_name: string; category: string; level?: number; xp?: number }, teamId: string) => {
        const response = await api.post(`/skill-tree?team_id=${teamId}`, data)
        return response.data
    },
    update: async (skillId: string, data: { skill_name?: string; category?: string; level?: number; xp?: number }, teamId: string) => {
        const response = await api.put(`/skill-tree/${skillId}?team_id=${teamId}`, data)
        return response.data
    },
    delete: async (skillId: string, teamId: string) => {
        const response = await api.delete(`/skill-tree/${skillId}?team_id=${teamId}`)
        return response.data
    },
    gainXP: async (data: { user_id: string; skill_name: string; xp_amount: number }, teamId: string) => {
        const response = await api.post(`/skill-tree/gain-xp?team_id=${teamId}`, data)
        return response.data
    },
    aiGaps: async (userId: string, teamId: string) => {
        const response = await api.get(`/skill-tree/ai-gaps/${userId}`, { params: { team_id: teamId } })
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

// ── Comments API ─────────────────────────────────────────────────────
// Backend prefix: /comments → /api/comments/{task_id}
export const commentsApi = {
    list: async (taskId: string) => {
        const response = await api.get(`/comments/${taskId}`)
        return response.data
    },
    create: async (taskId: string, content: string) => {
        const response = await api.post(`/comments/${taskId}`, { content })
        return response.data
    },
    update: async (taskId: string, commentId: string, content: string) => {
        const response = await api.put(`/comments/${taskId}/${commentId}`, { content })
        return response.data
    },
    delete: async (taskId: string, commentId: string) => {
        const response = await api.delete(`/comments/${taskId}/${commentId}`)
        return response.data
    },
}

// ── Attachments API ──────────────────────────────────────────────────
// Backend prefix: /attachments → /api/attachments/{task_id}
export const attachmentsApi = {
    list: async (taskId: string) => {
        const response = await api.get(`/attachments/${taskId}`)
        return response.data
    },
    upload: async (taskId: string, file: File) => {
        const formData = new FormData()
        formData.append('file', file)
        const response = await api.post(`/attachments/${taskId}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        return response.data
    },
    delete: async (taskId: string, attachmentId: string) => {
        const response = await api.delete(`/attachments/${taskId}/${attachmentId}`)
        return response.data
    },
    downloadUrl: (attachmentId: string) => `/api/attachments/${attachmentId}/download`,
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
// ── AI Task Workflow API ──────────────────────────────────────────
export const aiTaskWorkflowApi = {
    init: async (data: { team_id: string; initial_prompt: string; use_context?: boolean }) => {
        const response = await api.post('/ai-task-workflow/init', data)
        return response.data
    },
    answer: async (sessionId: string, answer: string) => {
        const response = await api.post(`/ai-task-workflow/${sessionId}/answer`, { answer })
        return response.data
    },
    commit: async (sessionId: string) => {
        const response = await api.post(`/ai-task-workflow/${sessionId}/commit`)
        return response.data
    },
}

// ── Admin API ────────────────────────────────────────────────────────
export interface AdminUser {
    id: string
    email: string
    full_name: string
    is_active: boolean
    is_superuser: boolean
    force_password_reset?: boolean
    two_factor_required?: boolean
    created_at: string | null
    team_count: number
}

export interface AdminUserListResponse {
    items: AdminUser[]
    total: number
    page: number
    size: number
}

export interface AdminStats {
    total_users: number
    active_users: number
    passive_users: number
    total_teams: number
    total_tasks: number
    tasks_by_status: Record<string, number>
    new_users_last_7_days: number
    active_ws_connections: number
    superuser_count: number
}

export interface AdminHealthDependency {
    status: string
    latency_ms: number | null
    detail?: string | null
}

export interface AdminHealth {
    generated_at: string
    api_uptime_seconds: number
    database: AdminHealthDependency
    redis: AdminHealthDependency
    cache: {
        admin_stats_cached: boolean
        system_settings_cached: boolean
    }
    active_ws_connections: number
}

export interface AdminSecurityOverview {
    generated_at: string
    failed_logins_24h: number
    blocked_logins_24h: number
    successful_logins_24h: number
    unresolved_events: number
    high_severity_open_events: number
    suspended_users: number
    frozen_teams: number
}

export interface AdminIpRiskItem {
    ip_address: string
    failed_attempts_24h: number
    blocked_attempts_24h: number
    successful_logins_24h: number
    unique_emails_24h: number
    risk_score: number
}

export interface AdminIpRiskResponse {
    generated_at: string
    items: AdminIpRiskItem[]
}

export interface AdminSecurityEvent {
    id: string
    event_type: string
    severity: string
    status: string
    email: string | null
    user_id: string | null
    ip_address: string | null
    user_agent: string | null
    reason: string | null
    metadata_: Record<string, unknown> | null
    resolved_at: string | null
    resolved_by_admin_id: string | null
    occurred_at: string
    created_at: string
    updated_at: string
}

export interface AdminSecurityEventListResponse {
    items: AdminSecurityEvent[]
    total: number
    page: number
    size: number
}

export interface AdminTeamOwner {
    id: string
    full_name: string
    email: string
}

export interface AdminTeamListItem {
    id: string
    name: string
    owner: AdminTeamOwner
    member_count: number
    task_count: number
    created_at: string
    status?: string
    role?: string
    deleted_at?: string | null
}

export interface AdminTeamListResponse {
    items: AdminTeamListItem[]
    total: number
    page: number
    size: number
}

export interface AdminTeamMemberInfo {
    id: string
    user_id: string
    full_name: string
    email: string
    role: string
    created_at: string
}

export interface AdminTeamColumnStat {
    id: string
    title: string
    task_count: number
}

export interface AdminTeamDetailResponse {
    id: string
    name: string
    description: string | null
    industry: string | null
    owner: AdminTeamOwner
    member_count: number
    task_count: number
    created_at: string
    updated_at: string | null
    recent_activity_count: number
    status: string
    members: AdminTeamMemberInfo[]
    columns_stats: AdminTeamColumnStat[]
    activity_distribution: { name: string; count: number }[]
}

export interface AdminLogItem {
    id: string
    team_id: string
    user_id: string | null
    action: string
    entity_type: string | null
    entity_id: string | null
    metadata_: any
    created_at: string
    user_email: string | null
    team_name: string | null
}

export interface AdminLogListResponse {
    items: AdminLogItem[]
    total: number
    page: number
    size: number
}

export interface AdminAuditLogDetail {
    changed_fields?: Record<string, { before: unknown; after: unknown }>
    before?: Record<string, unknown>
    after?: Record<string, unknown>
    is_rollback?: boolean
    rollback_from_audit_log_id?: string
}

export interface AdminAuditLogItem {
    id: string
    admin_email: string
    created_at: string
    detail: AdminAuditLogDetail | null
}

export interface AdminAuditLogListResponse {
    items: AdminAuditLogItem[]
    total: number
    page: number
    size: number
}

export interface AdminSettings {
    registration_enabled: boolean;
    max_teams_per_user: number;
    ai_features_enabled: boolean;
    announcement_message: string | null;
    site_name: string;
    maintenance_mode: boolean;
    require_email_verification: boolean;
    session_timeout_minutes: number;
    max_login_attempts: number;
    default_ai_model: string;
    system_email_sender: string;
    default_theme: string;
    team_member_limit?: number;
}

export interface AdminSettingsUpdate {
    registration_enabled?: boolean;
    max_teams_per_user?: number;
    ai_features_enabled?: boolean;
    announcement_message?: string | null;
    site_name?: string;
    maintenance_mode?: boolean;
    require_email_verification?: boolean;
    session_timeout_minutes?: number;
    max_login_attempts?: number;
    default_ai_model?: string;
    system_email_sender?: string;
    default_theme?: string;
    team_member_limit?: number;
}

export interface AdminTeamLicenseItem {
    team_id: string
    team_name: string
    owner_email: string | null
    member_count: number
    member_limit: number
    member_fill_ratio: number
    modules: string[]
    active_module_count: number
    task_count: number
}

export interface AdminTeamLicenseResponse {
    generated_at: string
    items: AdminTeamLicenseItem[]
}

export interface AdminAnnouncementItem {
    id: string
    title: string
    message: string
    target_type: string
    target_team_id: string | null
    scheduled_for: string
    status: string
    created_by_admin_id: string
    sent_at: string | null
    created_at: string
}

export interface CrisisModeResponse {
    message: string
    registration_enabled: boolean
    forced_2fa_users: number
    announcement_message: string | null
}

export interface LicenseCapacityForecastItem {
    team_id: string
    team_name: string
    member_count: number
    member_limit: number
    fill_ratio: number
    avg_daily_growth_30d: number
    estimated_days_to_limit: number | null
}

export interface LicenseCapacityForecastResponse {
    generated_at: string
    items: LicenseCapacityForecastItem[]
}

export interface AnnouncementSimulationResponse {
    estimated_reach_users: number
    estimated_reach_teams: number
    target_type: string
    target_team_id: string | null
}

export interface AdminScorecardResponse {
    week_start: string
    week_end: string
    resolved_security_events_week: number
    mitigated_high_risk_events_week: number
    completed_bulk_actions_week: number
}

export interface AdminTableViewPreset {
    id: string
    name: string
    hidden_columns: string[]
    sticky_first_column: boolean
}

export interface AdminDashboardTablePreferences {
    hidden_columns: string[]
    sticky_first_column: boolean
    saved_views: AdminTableViewPreset[]
    active_view_id: string | null
}

export interface AdminPreferencesResponse {
    dashboard_table: AdminDashboardTablePreferences
}

export interface AdminRiskHeatmapDayRow {
    day_key: string
    day_label: string
    hourly_scores: number[]
    hourly_events: number[]
}

export interface AdminRiskTimelinePoint {
    hour_label: string
    risk_score: number
    event_count: number
}

export interface AdminRiskHeatmapResponse {
    generated_at: string
    days: AdminRiskHeatmapDayRow[]
    timeline: AdminRiskTimelinePoint[]
}

export const adminApi = {
    stats: async (token: string): Promise<AdminStats> => {
        const response = await api.get<AdminStats>('/admin/stats', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    health: async (token: string): Promise<AdminHealth> => {
        const response = await api.get<AdminHealth>('/admin/health', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    securityOverview: async (token: string): Promise<AdminSecurityOverview> => {
        const response = await api.get<AdminSecurityOverview>('/admin/security/overview', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    ipRisk: async (token: string): Promise<AdminIpRiskResponse> => {
        const response = await api.get<AdminIpRiskResponse>('/admin/security/ip-risk', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    securityEvents: async (
        token: string,
        params?: { page?: number; size?: number; severity?: string; status_filter?: string; event_type?: string }
    ): Promise<AdminSecurityEventListResponse> => {
        const response = await api.get<AdminSecurityEventListResponse>('/admin/security/events', {
            headers: { Authorization: `Bearer ${token}` },
            params,
        })
        return response.data
    },
    resolveSecurityEvent: async (token: string, eventId: string): Promise<{ message: string; id: string }> => {
        const response = await api.patch<{ message: string; id: string }>(`/admin/security/events/${eventId}/resolve`, null, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    revokeSessions: async (token: string, userId?: string): Promise<{ message: string; updated: number }> => {
        const response = await api.post<{ message: string; updated: number }>(
            '/admin/security/revoke-sessions',
            userId ? { user_id: userId } : {},
            { headers: { Authorization: `Bearer ${token}` } }
        )
        return response.data
    },
    users: async (token: string, params?: { page?: number; size?: number; search?: string; status_filter?: string; role_filter?: string }): Promise<AdminUserListResponse> => {
        const response = await api.get<AdminUserListResponse>('/admin/users', {
            headers: { Authorization: `Bearer ${token}` },
            params
        })
        return response.data
    },
    getUserDetail: async (token: string, userId: string) => {
        const response = await api.get(`/admin/users/${userId}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    bulkUserAction: async (token: string, userIds: string[], action: string, role?: 'admin' | 'user') => {
        const response = await api.post<{message: string, updated: number}>(`/admin/users/bulk-action`, { user_ids: userIds, action, role }, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    awardBadgeToUser: async (token: string, userId: string, data: { team_id: string; badge_type: string; points?: number; reason?: string }) => {
        const response = await api.post(`/admin/users/${userId}/award`, data, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    updateUser: async (token: string, userId: string, data: { email?: string, full_name?: string, is_active?: boolean, is_superuser?: boolean, two_factor_required?: boolean, force_password_reset?: boolean }): Promise<AdminUser> => {
        const response = await api.patch<AdminUser>(`/admin/users/${userId}`, data, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    getPreferences: async (token: string): Promise<AdminPreferencesResponse> => {
        const response = await api.get<AdminPreferencesResponse>('/admin/preferences', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    updatePreferences: async (token: string, dashboardTable: AdminDashboardTablePreferences): Promise<AdminPreferencesResponse> => {
        const response = await api.patch<AdminPreferencesResponse>(
            '/admin/preferences',
            { dashboard_table: dashboardTable },
            { headers: { Authorization: `Bearer ${token}` } }
        )
        return response.data
    },
    teamLicenseOverview: async (token: string): Promise<AdminTeamLicenseResponse> => {
        const response = await api.get<AdminTeamLicenseResponse>('/admin/team-license-overview', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    teams: async (token: string, params?: { page?: number; size?: number; search?: string; order_by?: string; direction?: string }): Promise<AdminTeamListResponse> => {
        const response = await api.get<AdminTeamListResponse>('/admin/teams', {
            headers: { Authorization: `Bearer ${token}` },
            params
        })
        return response.data
    },
    teamDetail: async (token: string, teamId: string): Promise<AdminTeamDetailResponse> => {
        const response = await api.get<AdminTeamDetailResponse>(`/admin/teams/${teamId}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    logs: async (token: string, params?: { page?: number; size?: number }): Promise<AdminLogListResponse> => {
        const response = await api.get<AdminLogListResponse>('/admin/logs', {
            headers: { Authorization: `Bearer ${token}` },
            params
        })
        return response.data
    },
    freezeTeam: async (token: string, teamId: string, is_frozen: boolean): Promise<{ message: string, status: string }> => {
        const response = await api.patch<{ message: string, status: string }>(`/admin/teams/${teamId}/freeze`, { is_frozen }, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    deleteTeam: async (token: string, teamId: string): Promise<{ message: string, status: string }> => {
        const response = await api.delete<{ message: string, status: string }>(`/admin/teams/${teamId}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    restoreTeam: async (token: string, teamId: string): Promise<{ message: string, status: string }> => {
        const response = await api.post<{ message: string, status: string }>(`/admin/teams/${teamId}/restore`, null, {
            headers: { Authorization: `Bearer ${token}` }
        })
        return response.data
    },
    getSettings: async (token: string): Promise<AdminSettings> => {
        const response = await api.get<AdminSettings>('/admin/settings', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    updateSettings: async (token: string, data: AdminSettingsUpdate): Promise<AdminSettings> => {
        const response = await api.patch<AdminSettings>('/admin/settings', data, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    settingsHistory: async (token: string, params?: { page?: number; size?: number }): Promise<AdminAuditLogListResponse> => {
        const response = await api.get<AdminAuditLogListResponse>('/admin/settings/history', {
            headers: { Authorization: `Bearer ${token}` },
            params
        })
        return response.data
    },
    rollbackSettings: async (token: string, auditLogId: string): Promise<AdminSettings> => {
        const response = await api.post<AdminSettings>('/admin/settings/rollback', { audit_log_id: auditLogId }, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    scheduleAnnouncement: async (
        token: string,
        data: { title: string; message: string; scheduled_for: string; target_type: 'all' | 'team'; target_team_id?: string | null }
    ): Promise<AdminAnnouncementItem> => {
        const response = await api.post<AdminAnnouncementItem>('/admin/announcements/schedule', data, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    listScheduledAnnouncements: async (token: string): Promise<{ items: AdminAnnouncementItem[] }> => {
        const response = await api.get<{ items: AdminAnnouncementItem[] }>('/admin/announcements/schedule', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    enableCrisisMode: async (token: string, payload: { banner_message: string; force_2fa_for_all_users: boolean }): Promise<CrisisModeResponse> => {
        const response = await api.post<CrisisModeResponse>('/admin/crisis-mode/enable', payload, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    teamLicenseForecast: async (token: string): Promise<LicenseCapacityForecastResponse> => {
        const response = await api.get<LicenseCapacityForecastResponse>('/admin/team-license-forecast', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    simulateAnnouncement: async (
        token: string,
        payload: { target_type: 'all' | 'team'; target_team_id?: string | null }
    ): Promise<AnnouncementSimulationResponse> => {
        const response = await api.post<AnnouncementSimulationResponse>('/admin/announcements/simulate', payload, {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    scorecard: async (token: string): Promise<AdminScorecardResponse> => {
        const response = await api.get<AdminScorecardResponse>('/admin/scorecard', {
            headers: { Authorization: `Bearer ${token}` },
        })
        return response.data
    },
    riskHeatmap: async (token: string, days = 7): Promise<AdminRiskHeatmapResponse> => {
        const response = await api.get<AdminRiskHeatmapResponse>('/admin/security/risk-heatmap', {
            headers: { Authorization: `Bearer ${token}` },
            params: { days },
        })
        return response.data
    },
}
