'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Users, Loader2, AlertTriangle, RefreshCw, Search, Crown, ShieldCheck, User as UserIcon } from 'lucide-react'
import { teamsApi, Team, TeamMember } from '@/lib/api'
import TeamMemberCard from '@/components/team/TeamMemberCard'

// ── Role stats helper ────────────────────────────────────────────────
const ROLE_ORDER = ['owner', 'admin', 'member'] as const

function getRoleStats(members: TeamMember[]) {
  const counts: Record<string, number> = { owner: 0, admin: 0, member: 0 }
  members.forEach((m) => {
    counts[m.role] = (counts[m.role] || 0) + 1
  })
  return counts
}

// ── Container animation variants ─────────────────────────────────────
const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08 },
  },
}

const headerVariants = {
  hidden: { opacity: 0, y: -20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] },
  },
}

// ── Main Page ─────────────────────────────────────────────────────────
export default function TeamPage() {
  const [teams, setTeams] = useState<Team[]>([])
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null)
  const [members, setMembers] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [membersLoading, setMembersLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Guard: fetch only once
  const hasFetched = useRef(false)

  // ── Initial data fetch (runs only once) ────────────────────────────
  useEffect(() => {
    if (hasFetched.current) return
    hasFetched.current = true

    async function fetchTeams() {
      setLoading(true)
      setError('')
      try {
        const data = await teamsApi.list()
        setTeams(data || [])

        // Auto-select first team and load its members
        if (data && data.length > 0) {
          const firstId = data[0].id
          setSelectedTeamId(firstId)
          await loadMembers(firstId)
        }
      } catch (e: any) {
        setError(e?.response?.data?.detail || 'Takım verileri yüklenemedi.')
      } finally {
        setLoading(false)
      }
    }

    fetchTeams()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Load members for a team ────────────────────────────────────────
  async function loadMembers(teamId: string) {
    setMembersLoading(true)
    try {
      const data = await teamsApi.getMembers(teamId)
      setMembers(data || [])
    } catch {
      setMembers([])
    } finally {
      setMembersLoading(false)
    }
  }

  // ── Team switch handler ────────────────────────────────────────────
  function handleTeamSwitch(teamId: string) {
    if (teamId === selectedTeamId) return
    setSelectedTeamId(teamId)
    setSearchTerm('')
    loadMembers(teamId)
  }

  // ── Filtered members ───────────────────────────────────────────────
  const filtered = members.filter((m) => {
    if (!searchTerm.trim()) return true
    const q = searchTerm.toLowerCase()
    return (
      (m.full_name || '').toLowerCase().includes(q) ||
      (m.email || '').toLowerCase().includes(q)
    )
  })

  // Sort: owner first, then admin, then member
  const sorted = [...filtered].sort((a, b) => {
    return ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)
  })

  const roleStats = getRoleStats(members)
  const selectedTeam = teams.find((t) => t.id === selectedTeamId)

  // ── Loading state ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center">
              <Loader2 size={28} className="animate-spin text-violet-500" />
            </div>
          </div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Takım verileri yükleniyor…</p>
        </div>
      </div>
    )
  }

  // ── Error state ────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-5 text-slate-500">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center">
          <AlertTriangle size={28} className="text-amber-500" />
        </div>
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{error}</p>
        <button
          onClick={() => { hasFetched.current = false; window.location.reload() }}
          className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 transition-colors shadow-lg shadow-violet-500/20"
        >
          <RefreshCw size={14} /> Tekrar Dene
        </button>
      </div>
    )
  }

  // ── Empty state ────────────────────────────────────────────────────
  if (teams.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-5 text-slate-400">
        <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-center">
          <Users size={36} className="text-slate-300 dark:text-slate-500" />
        </div>
        <p className="text-sm font-medium">Henüz bir takım bulunamadı.</p>
      </div>
    )
  }

  // ── Main render ────────────────────────────────────────────────────
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      className="h-full flex flex-col gap-6 pb-6"
    >
      {/* ── Header ─────────────────────────────────────────────────── */}
      <motion.div variants={headerVariants} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <Users size={20} className="text-white" />
            </div>
            Takım Üyeleri
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 ml-[52px]">
            {selectedTeam ? selectedTeam.name : 'Takım arkadaşlarını görüntüle'}
            {members.length > 0 && (
              <span className="ml-2 text-violet-500 font-semibold">· {members.length} kişi</span>
            )}
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            className="block w-full pl-10 pr-4 py-2.5 border border-slate-200 dark:border-white/[0.08] rounded-xl bg-white dark:bg-[#111113] text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400/50 transition-all"
            placeholder="İsim veya e-posta ara…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </motion.div>

      {/* ── Team tabs (if multiple teams) ───────────────────────────── */}
      {teams.length > 1 && (
        <motion.div variants={headerVariants} className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {teams.map((team) => (
            <button
              key={team.id}
              onClick={() => handleTeamSwitch(team.id)}
              className={`
                shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200
                ${selectedTeamId === team.id
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-500/25'
                  : 'bg-white dark:bg-[#111113] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/[0.06] hover:border-violet-300 dark:hover:border-violet-500/30 hover:text-violet-600 dark:hover:text-violet-400'
                }
              `}
            >
              {team.name}
            </button>
          ))}
        </motion.div>
      )}

      {/* ── Role summary chips ─────────────────────────────────────── */}
      {members.length > 0 && (
        <motion.div variants={headerVariants} className="flex items-center gap-3 flex-wrap">
          {[
            { key: 'owner', label: 'Sahip', icon: <Crown size={13} />, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200/60 dark:border-amber-500/20' },
            { key: 'admin', label: 'Yönetici', icon: <ShieldCheck size={13} />, color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border-blue-200/60 dark:border-blue-500/20' },
            { key: 'member', label: 'Üye', icon: <UserIcon size={13} />, color: 'text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-600/20' },
          ].map(({ key, label, icon, color }) => (
            <div key={key} className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border ${color}`}>
              {icon}
              {roleStats[key] || 0} {label}
            </div>
          ))}
        </motion.div>
      )}

      {/* ── Member cards grid ──────────────────────────────────────── */}
      {membersLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 size={24} className="animate-spin text-violet-400" />
            <p className="text-sm text-slate-400">Üyeler yükleniyor…</p>
          </div>
        </div>
      ) : sorted.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-slate-400">
          <Users size={32} className="text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-medium">
            {searchTerm ? 'Aramayla eşleşen üye bulunamadı.' : 'Bu takımda henüz üye yok.'}
          </p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          key={selectedTeamId}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 overflow-y-auto flex-1"
        >
          {sorted.map((member, index) => (
            <TeamMemberCard
              key={member.id}
              fullName={member.full_name}
              email={member.email}
              role={member.role}
              createdAt={member.created_at}
              index={index}
            />
          ))}
        </motion.div>
      )}
    </motion.div>
  )
}
