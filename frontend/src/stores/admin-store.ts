import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

interface AdminUser {
    id: string
    email: string
    full_name: string
    is_superuser: boolean
}

interface AdminState {
    adminToken: string | null
    adminUser: AdminUser | null
    isAdminAuthenticated: boolean
    _hasHydrated: boolean
    setAdminAuth: (token: string, user: AdminUser) => void
    adminLogout: () => void
    setHasHydrated: (state: boolean) => void
}

export const useAdminStore = create<AdminState>()(
    persist(
        (set) => ({
            adminToken: null,
            adminUser: null,
            isAdminAuthenticated: false,
            _hasHydrated: false,

            setAdminAuth: (token, user) => {
                set({ adminToken: token, adminUser: user, isAdminAuthenticated: true })
            },

            adminLogout: () => {
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('zenteam-admin-auth')
                }
                set({ adminToken: null, adminUser: null, isAdminAuthenticated: false })
            },

            setHasHydrated: (state) => {
                set({ _hasHydrated: state })
            },
        }),
        {
            name: 'zenteam-admin-auth',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({
                adminToken: state.adminToken,
                adminUser: state.adminUser,
                isAdminAuthenticated: state.isAdminAuthenticated,
            }),
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true)
            },
        }
    )
)
