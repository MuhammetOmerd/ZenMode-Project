import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export interface ActiveWorkspace {
    id: string
    name: string
    role: string
    industry?: string
    member_count?: number
    status?: string
}

interface WorkspaceState {
    activeWorkspace: ActiveWorkspace | null
    setActiveWorkspace: (ws: ActiveWorkspace) => void
    clearActiveWorkspace: () => void
}

export const useWorkspaceStore = create<WorkspaceState>()(
    persist(
        (set) => ({
            activeWorkspace: null,

            setActiveWorkspace: (ws) => {
                set({ activeWorkspace: ws })
            },

            clearActiveWorkspace: () => {
                set({ activeWorkspace: null })
            },
        }),
        {
            name: 'zenteam-workspace',
            storage: createJSONStorage(() => localStorage),
            partialize: (state) => ({
                activeWorkspace: state.activeWorkspace,
            }),
        }
    )
)
