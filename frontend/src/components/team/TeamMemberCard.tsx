'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Crown, ShieldCheck, User, Mail } from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────────
export interface TeamMemberCardProps {
  fullName: string | null
  email: string | null
  role: 'owner' | 'admin' | 'member'
  createdAt?: string
  /** 0-based index for stagger animation delay */
  index: number
}

// ── Role config ──────────────────────────────────────────────────────
const ROLE_CONFIG: Record<
  string,
  { label: string; gradient: string; icon: React.ReactNode; ring: string; badgeBg: string }
> = {
  owner: {
    label: 'Sahip',
    gradient: 'from-amber-400 to-orange-500',
    icon: <Crown size={12} />,
    ring: 'ring-amber-400/40',
    badgeBg: 'bg-gradient-to-r from-amber-500/15 to-orange-500/15 text-amber-600 dark:text-amber-400 border-amber-300/40 dark:border-amber-500/30',
  },
  admin: {
    label: 'Yönetici',
    gradient: 'from-blue-400 to-indigo-500',
    icon: <ShieldCheck size={12} />,
    ring: 'ring-blue-400/40',
    badgeBg: 'bg-gradient-to-r from-blue-500/15 to-indigo-500/15 text-blue-600 dark:text-blue-400 border-blue-300/40 dark:border-blue-500/30',
  },
  member: {
    label: 'Üye',
    gradient: 'from-slate-400 to-slate-500',
    icon: <User size={12} />,
    ring: 'ring-slate-300/30',
    badgeBg: 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200/60 dark:border-slate-600/30',
  },
}

// ── Avatar helpers ───────────────────────────────────────────────────
const AVATAR_GRADIENTS = [
  'from-violet-500 to-purple-600',
  'from-blue-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-indigo-500 to-blue-600',
  'from-fuchsia-500 to-pink-500',
  'from-teal-400 to-emerald-500',
]

function djb2(str: string): number {
  let hash = 5381
  for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
  return Math.abs(hash)
}

function getInitials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return (parts[0][0] || '?').toUpperCase()
}

function avatarGradient(name: string): string {
  return AVATAR_GRADIENTS[djb2(name) % AVATAR_GRADIENTS.length]
}

// ── Card animation variants ──────────────────────────────────────────
const cardVariants = {
  hidden: { opacity: 0, y: -40, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: i * 0.08,
      duration: 0.5,
      ease: [0.25, 0.46, 0.45, 0.94],
    },
  }),
}

// ── Component ────────────────────────────────────────────────────────
export default function TeamMemberCard({
  fullName,
  email,
  role,
  index,
}: TeamMemberCardProps) {
  const name = fullName || 'İsimsiz Kullanıcı'
  const initials = getInitials(name)
  const gradient = avatarGradient(name)
  const roleInfo = ROLE_CONFIG[role] || ROLE_CONFIG.member

  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{
        scale: 1.04,
        boxShadow: '0 8px 40px rgba(124, 58, 237, 0.15), 0 0 0 1px rgba(124, 58, 237, 0.1)',
      }}
      className={`
        relative group rounded-2xl p-6 cursor-default
        bg-white dark:bg-[#111113]
        border border-slate-200/80 dark:border-white/[0.06]
        shadow-sm hover:shadow-xl
        transition-shadow duration-300
      `}
    >
      {/* Subtle radial glow on hover */}
      <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(124,58,237,0.06),transparent_60%)]" />

      {/* Content */}
      <div className="relative flex flex-col items-center text-center gap-4">
        {/* Avatar */}
        <div className={`relative w-16 h-16 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg group-hover:shadow-xl transition-shadow duration-300`}>
          <span className="text-white text-xl font-bold tracking-tight select-none">
            {initials}
          </span>
          {/* Status ring on hover */}
          <div className={`absolute -inset-1 rounded-full ring-2 ${roleInfo.ring} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
        </div>

        {/* Name */}
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
            {name}
          </h3>
          {email && (
            <div className="flex items-center justify-center gap-1.5 mt-1.5">
              <Mail size={12} className="text-slate-400 dark:text-slate-500 shrink-0" />
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                {email}
              </span>
            </div>
          )}
        </div>

        {/* Role badge */}
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full border ${roleInfo.badgeBg}`}>
          {roleInfo.icon}
          {roleInfo.label}
        </span>
      </div>
    </motion.div>
  )
}
