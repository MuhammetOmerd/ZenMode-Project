/**
 * Realtime Store — manages the live WebSocket connection and presence state.
 *
 * The socket is created when `connect()` is called (from the dashboard layout)
 * and lives for the duration of the session. All pages subscribe to events
 * through `getSocket()`.
 */

import { create } from 'zustand'
import { ZenSocket } from '@/lib/websocket'

export interface OnlineUser {
  user_id: string
  name: string
  page?: string
}

interface RealtimeState {
  socket: ZenSocket | null
  connected: boolean
  onlineUsers: OnlineUser[]

  connect: (teamId: string, token: string) => void
  disconnect: () => void
  setOnlineUsers: (users: OnlineUser[]) => void
  getSocket: () => ZenSocket | null
}

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  socket: null,
  connected: false,
  onlineUsers: [],

  connect: (teamId: string, token: string) => {
    // Tear down any existing connection first
    get().disconnect()

    const socket = new ZenSocket(
      teamId,
      token,
      // onConnected
      () => set({ connected: true }),
      // onDisconnected
      () => set({ connected: false }),
    )

    // Track online users from presence events
    socket.on('presence.update', (payload) => {
      const p = payload as { online_users: OnlineUser[] }
      set({ onlineUsers: p.online_users ?? [] })
    })

    set({ socket, connected: false })
  },

  disconnect: () => {
    get().socket?.close()
    set({ socket: null, connected: false, onlineUsers: [] })
  },

  setOnlineUsers: (users) => set({ onlineUsers: users }),

  getSocket: () => get().socket,
}))
