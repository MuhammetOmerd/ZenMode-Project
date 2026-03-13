// User types
export interface User {
    id: string
    email: string
    full_name: string
    is_active: boolean
    created_at: string
}

// Team types
export interface Team {
    id: string
    name: string
    description?: string
    industry?: string
    owner_id: string
    created_at: string
}

// Task types
export interface Task {
    id: string
    team_id: string
    assignee_id?: string
    created_by_id: string
    title: string
    description?: string
    status: 'todo' | 'in_progress' | 'in_review' | 'completed' | 'cancelled'
    priority: 'low' | 'medium' | 'high' | 'urgent'
    difficulty_level: number
    skill_match_score?: number
    ai_recommendations?: Record<string, any>
    due_date?: string
    completed_at?: string
    created_at: string
}

// Daily Report types
export interface DailyReport {
    id: string
    user_id: string
    team_id: string
    report_date: string
    tasks_completed?: Record<string, any>
    summary?: string
    ai_score?: number
    ai_feedback?: Record<string, any>
    missing_details?: Record<string, any>
    submitted_at?: string
    created_at: string
}

// Reward types
export interface Reward {
    id: string
    user_id: string
    team_id: string
    badge_type: string
    points: number
    reason?: string
    created_at: string
}

// API Response types
export interface PaginatedResponse<T> {
    items: T[]
    total: number
    page: number
    size: number
}
