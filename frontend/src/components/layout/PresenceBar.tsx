'use client'

/**
 * PresenceBar — shows who is online in the active workspace.
 *
 * Renders coloured avatar-dots in the top header. Each dot is the user's
 * initials with a subtle tooltip showing the full name.
 * A green pulsing ring on the leftmost slot indicates "live" connection.
 */

import { useRealtimeStore } from '@/stores/realtime-store'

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
        {shown.map((u, i) => (
          <div
            key={u.user_id}
            title={u.name}
            className={`
              relative w-7 h-7 rounded-full flex items-center justify-center
              text-white text-[10px] font-semibold ring-2 ring-white cursor-default
              ${COLORS[i % COLORS.length]}
            `}
          >
            {initials(u.name)}
          </div>
        ))}

        {overflow > 0 && (
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold bg-slate-200 text-slate-600 ring-2 ring-white">
            +{overflow}
          </div>
        )}
      </div>
    </div>
  )
}
