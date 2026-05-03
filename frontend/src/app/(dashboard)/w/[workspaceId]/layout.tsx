'use client'

import { useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useAuthStore } from '@/stores/auth-store'
import { teamsApi } from '@/lib/api'

export default function WorkspaceLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const router = useRouter()
    const { workspaceId } = useParams<{ workspaceId: string }>()
    const { activeWorkspace, setActiveWorkspace } = useWorkspaceStore()
    const { user } = useAuthStore()

    useEffect(() => {
        // If workspace is already set and matches, skip
        if (activeWorkspace?.id === workspaceId) return

        const loadWorkspace = async () => {
            try {
                const team = await teamsApi.getTeam(workspaceId)
                if (!team) {
                    router.replace('/workspaces')
                    return
                }

                // Determine user role
                let role = 'member'
                if (team.owner_id === user?.id) {
                    role = 'owner'
                } else {
                    const member = team.members?.find((m: any) => m.user_id === user?.id)
                    role = member?.role || 'member'
                }

                setActiveWorkspace({
                    id: team.id,
                    name: team.name,
                    role,
                    industry: team.industry ?? undefined,
                    member_count: team.member_count ?? team.members?.length ?? 0,
                    status: (team as any).status || 'active',
                })
            } catch (err) {
                if (process.env.NODE_ENV !== 'production') {
                    console.error('[WorkspaceLayout] Failed to load workspace:', err)
                }
                router.replace('/workspaces')
            }
        }

        loadWorkspace()
    }, [workspaceId, activeWorkspace?.id, user?.id, setActiveWorkspace, router])

    return <>{children}</>
}
