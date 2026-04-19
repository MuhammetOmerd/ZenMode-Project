import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

interface User {
    id: string
    email: string
    full_name: string
    is_active?: boolean
    created_at?: string
    preferences?: {
        avatarColor?: string
        role?: string
        onboarding_completed?: boolean
        [key: string]: unknown
    }
}

interface AuthState {
    token: string | null
    user: User | null
    isAuthenticated: boolean
    _hasHydrated: boolean
    setAuth: (token: string, user: User) => void
    logout: () => void
    updateUser: (user: Partial<User>) => void
    setHasHydrated: (state: boolean) => void
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            token: null,
            user: null,
            isAuthenticated: false,
            _hasHydrated: false,

            setAuth: (token, user) => {
                if (typeof window !== 'undefined') {
                    localStorage.setItem('token', token)
                }
                set({ token, user, isAuthenticated: true })
            },

            logout: () => {
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('token')
                    localStorage.removeItem('zenteam-auth')
                    localStorage.removeItem('zenteam-onboarding-done')
                }
                set({ token: null, user: null, isAuthenticated: false })
            },

            updateUser: (userData) => {
                const currentUser = get().user
                if (currentUser) {
                    set({ user: { ...currentUser, ...userData } })
                }
            },

            setHasHydrated: (state) => {
                set({ _hasHydrated: state })
            },
        }),
        {
            name: 'zenteam-auth',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({
                token: state.token,
                user: state.user,
                isAuthenticated: state.isAuthenticated,
            }),
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true)
            },
        }
    )
)
