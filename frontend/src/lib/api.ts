import axios from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export const api = axios.create({
    baseURL: `${API_URL}/api`,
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

// Auth API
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
}

// Tasks API
export const tasksApi = {
    list: async (teamId?: string) => {
        const response = await api.get('/tasks', { params: { team_id: teamId } })
        return response.data
    },
    create: async (data: any) => {
        const response = await api.post('/tasks', data)
        return response.data
    },
    // TODO: Add more task endpoints
}

// Daily Reports API
export const dailyReportsApi = {
    list: async () => {
        const response = await api.get('/daily-reports')
        return response.data
    },
    submit: async (data: any) => {
        const response = await api.post('/daily-reports', data)
        return response.data
    },
    // TODO: Add more endpoints
}

// Teams API
export const teamsApi = {
    list: async () => {
        const response = await api.get('/teams')
        return response.data
    },
    create: async (data: any) => {
        const response = await api.post('/teams', data)
        return response.data
    },
    // TODO: Add more endpoints
}

// Rewards API
export const rewardsApi = {
    list: async () => {
        const response = await api.get('/rewards')
        return response.data
    },
    leaderboard: async (teamId: string) => {
        const response = await api.get('/rewards/leaderboard', { params: { team_id: teamId } })
        return response.data
    },
    // TODO: Add more endpoints
}
