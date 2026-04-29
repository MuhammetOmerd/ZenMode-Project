/**
 * ZenSocket — lightweight WebSocket client with auto-reconnect and heartbeat.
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
const API_BASE = BACKEND_URL

const INITIAL_RETRY_MS = 1_000
const MAX_RETRY_MS = 30_000
const HEARTBEAT_INTERVAL_MS = 25_000
const PAGE_CHANGE_DEBOUNCE_MS = 300

/**
 * Fetch a short-lived WS ticket from the backend.
 * The ticket is single-use and expires in 30 s — avoids putting the JWT in the URL.
 */
async function fetchWsTicket(token: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/ws-ticket`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.ticket ?? null
  } catch {
    return null
  }
}

export class ZenSocket {
  private ws: WebSocket | null = null
  private handlers = new Map<string, Set<EventHandler>>()
  private retryMs = INITIAL_RETRY_MS
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private pageDebounceTimer: ReturnType<typeof setTimeout> | null = null
  private _lastPage = ''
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

  private async _connect() {
    if (this.closed) return

    // Prefer short-lived ticket; fall back to raw token if ticket fetch fails
    const ticket = await fetchWsTicket(this.token)
    const url = ticket
      ? `${WS_BASE}/api/ws/${this.teamId}?ticket=${ticket}`
      : `${WS_BASE}/api/ws/${this.teamId}?token=${this.token}`

    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      this.retryMs = INITIAL_RETRY_MS
      this._startHeartbeat()
      // Re-announce our page after reconnect so teammates see it immediately
      if (this._lastPage) {
        setTimeout(() => this._sendRaw({ type: 'user.page_changed', page: this._lastPage }), 150)
      }
      this.onConnected?.()
    }

    this.ws.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data)
        // pong is handled silently (heartbeat ACK)
        if ((msg as unknown as { type: string }).type === 'pong') return
        
        // Dispatch globally for components not using hooks
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent(msg.type, { detail: msg.payload }))
        }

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
      this._stopHeartbeat()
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

  private _startHeartbeat() {
    this._stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      this._sendRaw({ type: 'ping' })
    }, HEARTBEAT_INTERVAL_MS)
  }

  private _stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private _sendRaw(data: object) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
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

  /** Notify teammates which page you're viewing. Debounced 300ms. */
  sendPageChange(page: string) {
    this._lastPage = page
    if (this.pageDebounceTimer) clearTimeout(this.pageDebounceTimer)
    this.pageDebounceTimer = setTimeout(() => {
      this._sendRaw({ type: 'user.page_changed', page })
    }, PAGE_CHANGE_DEBOUNCE_MS)
  }

  /** Permanently close the socket (no reconnect). */
  close() {
    this.closed = true
    this._stopHeartbeat()
    if (this.retryTimer) clearTimeout(this.retryTimer)
    if (this.pageDebounceTimer) clearTimeout(this.pageDebounceTimer)
    this.ws?.close()
  }

  get isOpen() {
    return this.ws?.readyState === WebSocket.OPEN
  }
}
