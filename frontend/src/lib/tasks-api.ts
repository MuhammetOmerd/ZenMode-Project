/**
 * tasks-api.ts — Merkezi api.ts üzerinden çalışır.
 * Auth token otomatik eklenir (axios interceptor sayesinde).
 * Tüm metodlar artık team_id (teamId) parametresi alır.
 */
import { tasksApi as _tasksApi, columnsApi, dashboardApi as _dashboardApi } from './api'

// ── Types ────────────────────────────────────────────────────────────

export interface Column {
    id: string
    title: string
    position: number
    team_id: string
    created_at: string
    updated_at: string
}

export interface Task {
    id: string
    title: string
    description?: string | null
    column_id: string
    points: number
    tags: string[]
    assignee_avatar: string | null
    progress: number | null
    priority: string
    team_id: string
    created_at: string
    updated_at: string
    comments_count?: number
    attachments_count?: number
    ai_suggestion?: string | null
    ai_warning?: string | null
}

export interface DashboardSummary {
    global: {
        totalTasks: number
        doneTasks: number
        completionRate: number
        healthScore: number | string
        healthTrend: string
    }
    columns: { id: string; title: string; count: number }[]
}

// ── API (team-scoped) ────────────────────────────────────────────────

export const tasksApi = {
    // Fetchers that accept teamId
    getColumns: (teamId: string) => columnsApi.list(teamId),
    createColumn: (teamId: string, title: string) => columnsApi.create({ title }, teamId),
    updateColumn: (colId: string, teamId: string, data: { title?: string; position?: number }) =>
        columnsApi.update(colId, data, teamId),
    deleteColumn: (colId: string, teamId: string) => columnsApi.delete(colId, teamId),
    getAll: (teamId: string, params?: Parameters<typeof _tasksApi.list>[1]) =>
        _tasksApi.list(teamId, params),
    getById: (id: string, teamId: string) => _tasksApi.getById(id, teamId),
    create: (data: Parameters<typeof _tasksApi.create>[0], teamId: string) =>
        _tasksApi.create(data, teamId),
    update: (id: string, data: Parameters<typeof _tasksApi.update>[1], teamId: string) =>
        _tasksApi.update(id, data, teamId),
    move: (id: string, column_id: string, teamId: string) =>
        _tasksApi.move(id, column_id, teamId),
    delete: (id: string, teamId: string) => _tasksApi.delete(id, teamId),
    stats: (teamId: string) => _tasksApi.stats(teamId),
    batch: (data: Parameters<typeof _tasksApi.batch>[0], teamId: string) =>
        _tasksApi.batch(data, teamId),
}

export const dashboardApi = {
    summary: (teamId: string) => _dashboardApi.summary(teamId),
    getSummary: (teamId: string) => _dashboardApi.summary(teamId),
}
