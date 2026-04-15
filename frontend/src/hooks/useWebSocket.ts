/**
 * useWebSocket — subscribe to real-time events from the active team socket.
 *
 * Example:
 *   useWebSocket('task.moved', (payload, userId) => {
 *     const { task_id, column_id } = payload as { task_id: string; column_id: string }
 *     // update local state…
 *   })
 */

import { useEffect, useRef } from 'react'
import { useRealtimeStore } from '@/stores/realtime-store'

export function useWebSocket(
  eventType: string,
  handler: (payload: unknown, userId: string) => void,
) {
  const getSocket = useRealtimeStore((s) => s.getSocket)

  // Keep a ref to the latest handler so the subscription never goes stale
  // even when the caller passes an inline arrow function that changes identity
  // on every render. The socket subscription is stable; only the ref is updated.
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return
    const unsub = socket.on(eventType, (payload, userId) => handlerRef.current(payload, userId))
    return unsub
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
