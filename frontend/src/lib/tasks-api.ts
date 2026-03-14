/**
 * tasks-api.ts — Merkezi api.ts üzerinden çalışır.
 * Auth token otomatik eklenir (axios interceptor sayesinde).
 */
import { tasksApi as _tasksApi, columnsApi, dashboardApi as _dashboardApi } from './api'

// ── Types ────────────────────────────────────────────────────────────

export interface Column {
    id: string
    title: string
    position: number
    count: number
}

export interface Task {
    id: string
    title: string
    column_id: string
    points: number
    tags: string[]
    assignee_avatar: string | null
    comments_count: number
    attachments_count: number
    ai_suggestion: string | null
    ai_warning: string | null
    progress: number | null
    priority: string
    created_at: string
    updated_at: string
}

export interface DashboardSummary {
    health: { score: string; trend: string }
    bottlenecks: { count: number }
    risk: { confidence: string }
    global: { healthScore: string; healthTrend: string }
    tasks: {
        total: number
        done: number
        inProgress: number
        highPriority: number
        completionRate: number
        recentlyCompleted: { id: string; title: string; updated_at: string }[]
    }
    totalDelayDays: string
    userXp: string
    unreadNotifications: number
}

// ── API (geriye dönük uyumlu + yeni metodlar) ────────────────────────

export const tasksApi = {
    // Eski isimler (mevcut bileşenler için)
    getAll: () => _tasksApi.list(),
    getColumns: () => columnsApi.list(),

    // Yeni / tam isimler
    list: (params?: Parameters<typeof _tasksApi.list>[0]) => _tasksApi.list(params),
    getById: (id: string) => _tasksApi.getById(id),
    create: (data: Parameters<typeof _tasksApi.create>[0]) => _tasksApi.create(data),
    update: (id: string, data: Parameters<typeof _tasksApi.update>[1]) => _tasksApi.update(id, data),
    move: (id: string, column_id: string) => _tasksApi.move(id, column_id),
    delete: (id: string) => _tasksApi.delete(id),
    stats: () => _tasksApi.stats(),
    batch: (data: Parameters<typeof _tasksApi.batch>[0]) => _tasksApi.batch(data),
}

export const dashboardApi = {
    // Eski isim (mevcut bileşenler için)
    getSummary: () => _dashboardApi.summary(),

    // Yeni isim
    summary: () => _dashboardApi.summary(),
}
