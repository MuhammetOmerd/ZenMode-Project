/**
 * ZenSocket — lightweight WebSocket client with auto-reconnect.
 *
 * Usage:
 *   const socket = new ZenSocket(teamId, token)
 *   const unsub = socket.on('task.moved', (payload, userId) => { ... })
 *   socket.sendPageChange('/tasks')
 *   socket.close()
 */

type EventHandler = (payload: unknown, userId: string) => void

interface WsMessage {
  type: string
  payload: unknown
  user_id: string
  team_id: string
  timestamp: string
}

// Derive WS base URL from NEXT_PUBLIC_API_URL (already in docker-compose).
// Replace http(s) → ws(s) so the same env var works for both REST and WS.
const BACKEND_URL =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) ||
  'http://localhost:8000'

const WS_BASE = BACKEND_URL.replace(/^http/, 'ws')

const INITIAL_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000

export class ZenSocket {
  private ws: WebSocket | null = null
  private handlers = new Map<string, Set<EventHandler>>()
  private retryMs = INITIAL_RETRY_MS
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private closed = false

  constructor(
    private teamId: string,
    private token: string,
    public onConnected?: () => void,
    public onDisconnected?: () => void,
  ) {
    this._connect()
  }

  // ── Connection lifecycle ────────────────────────────────────────

  private _connect() {
    if (this.closed) return
    const url = `${WS_BASE}/api/ws/${this.teamId}?token=${this.token}`
    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      this.retryMs = INITIAL_RETRY_MS
      this.onConnected?.()
    }

    this.ws.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data)
        const handlers = this.handlers.get(msg.type)
        if (handlers) {
          handlers.forEach((h) => h(msg.payload, msg.user_id))
        }
        // Always fire wildcard handlers
        const wildcards = this.handlers.get('*')
        if (wildcards) {
          wildcards.forEach((h) => h(msg, msg.user_id))
        }
      } catch {
        // malformed message — ignore
      }
    }

    this.ws.onclose = () => {
      this.onDisconnected?.()
      if (!this.closed) {
        this._scheduleReconnect()
      }
    }

    this.ws.onerror = () => {
      // onclose fires right after onerror, reconnect is handled there
    }
  }

  private _scheduleReconnect() {
    this.retryTimer = setTimeout(() => {
      this.retryMs = Math.min(this.retryMs * 2, MAX_RETRY_MS)
      this._connect()
    }, this.retryMs)
  }

  // ── Public API ──────────────────────────────────────────────────

  /**
   * Subscribe to an event type. Returns an unsubscribe function.
   * Use `'*'` to receive every message (the raw WsMessage is passed as payload).
   */
  on(eventType: string, handler: EventHandler): () => void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set())
    }
    this.handlers.get(eventType)!.add(handler)
    return () => this.handlers.get(eventType)?.delete(handler)
  }

  /** Notify teammates which page you're viewing. */
  sendPageChange(page: string) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'user.page_changed', page }))
    }
  }

  /** Permanently close the socket (no reconnect). */
  close() {
    this.closed = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.ws?.close()
  }

  get isOpen() {
    return this.ws?.readyState === WebSocket.OPEN
  }
}
