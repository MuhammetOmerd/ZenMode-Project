/**
 * useWebSocket — subscribe to real-time events from the active team socket.
 *
 * Example:
 *   useWebSocket('task.moved', (payload, userId) => {
 *     const { task_id, column_id } = payload as { task_id: string; column_id: string }
 *     // update local state…
 *   })
 */

import { useEffect } from 'react'
import { useRealtimeStore } from '@/stores/realtime-store'

export function useWebSocket(
  eventType: string,
  handler: (payload: unknown, userId: string) => void,
) {
  const getSocket = useRealtimeStore((s) => s.getSocket)

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const unsub = socket.on(eventType, handler)
    return unsub
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, getSocket])
}

/**
 * usePagePresence — announce to teammates which page you're on.
 *
 * Call once per page with the route string, e.g. "/tasks".
 */
export function usePagePresence(page: string) {
  const getSocket = useRealtimeStore((s) => s.getSocket)

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    socket.sendPageChange(page)
  }, [page, getSocket])
}
