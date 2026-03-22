'use client'

/**
 * PresenceBar — shows who is online in the active workspace.
 *
 * Renders coloured avatar-dots in the top header. Each dot is the user's
 * initials with a tooltip showing their name and current page.
 * A green pulsing ring on the left indicates "live" connection.
 * The current user's avatar has a white ring to distinguish it.
 */

import { useRealtimeStore } from '@/stores/realtime-store'
import { useAuthStore } from '@/stores/auth-store'

const COLORS = [
  'bg-violet-500',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-indigo-500',
  'bg-teal-500',
  'bg-orange-500',
]

// Human-readable page labels
const PAGE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/tasks': 'Görevler',
  '/workspaces': 'Workspaceler',
  '/settings': 'Ayarlar',
  '/profile': 'Profil',
}

function pageLabel(page: string | undefined): string {
  if (!page) return ''
  if (PAGE_LABELS[page]) return PAGE_LABELS[page]
  // /w/abc123/tasks → last meaningful segment
  const parts = page.split('/').filter(Boolean)
  const last = parts[parts.length - 1]
  if (!last || last.length > 30) return ''
  // skip UUIDs / IDs
  if (/^[0-9a-f-]{8,}$/i.test(last)) return ''
  return last.charAt(0).toUpperCase() + last.slice(1)
}

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export default function PresenceBar() {
  const { connected, onlineUsers } = useRealtimeStore()
  const { user: me } = useAuthStore()

  if (!connected && onlineUsers.length === 0) return null

  const MAX_SHOWN = 5
  const shown = onlineUsers.slice(0, MAX_SHOWN)
  const overflow = onlineUsers.length - MAX_SHOWN

  return (
    <div className="flex items-center gap-2">
      {/* Live indicator */}
      <span className="flex items-center gap-1.5 text-xs text-slate-500">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
        Canlı
      </span>

      {/* Avatar stack */}
      <div className="flex -space-x-1.5">
        {shown.map((u, i) => {
          const isMe = u.user_id === me?.id
          const label = pageLabel(u.page)
          const tooltip = label ? `${u.name} · ${label}` : u.name

          return (
            <div
              key={u.user_id}
              title={tooltip}
              className={`
                relative w-7 h-7 rounded-full flex items-center justify-center
                text-white text-[10px] font-semibold cursor-default
                ${COLORS[i % COLORS.length]}
                ${isMe ? 'ring-2 ring-emerald-400' : 'ring-2 ring-white'}
              `}
            >
              {initials(u.name)}
              {/* Online dot */}
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full border border-white" />
            </div>
          )
        })}

        {overflow > 0 && (
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold bg-slate-200 text-slate-600 ring-2 ring-white">
            +{overflow}
          </div>
        )}
      </div>
    </div>
  )
}
