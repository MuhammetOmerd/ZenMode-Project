'use client'

import { useEffect, useRef, useState } from 'react'
import { skillTreeApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import {
    Sparkles, Plus, TrendingUp, Brain, Target, Star,
    Monitor, Server, Palette, Cloud, Users, MessageCircle, X,
} from 'lucide-react'

// XP thresholds per level — must match backend skill_tree.py
const XP_THRESHOLDS: Record<number, number> = {
    1: 0, 2: 100, 3: 250, 4: 500, 5: 800,
    6: 1200, 7: 1700, 8: 2400, 9: 3200, 10: 4200,
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
    frontend: Monitor,
    backend: Server,
    design: Palette,
    devops: Cloud,
    data: Brain,
    management: Users,
    communication: MessageCircle,
    general: Star,
}

interface Skill {
    id: number
    user_id: string
    skill_name: string
    category: string
    level: number
    xp: number
    xp_to_next: number
}

interface Category {
    id: string
    name: string
    color: string
    icon: string
}

interface GapRecommendation {
    type: string
    severity: string
    category?: string
    category_name?: string
    skill_name?: string
    current_level?: number
    message: string
    suggested_skills?: string[]
    xp_needed?: number
}

interface GapsData {
    completeness_score: number
    total_skills: number
    recommendations: GapRecommendation[]
    strength_areas: string[]
    weakness_areas: string[]
}

export default function SkillTreePage() {
    const { user } = useAuthStore()
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id ?? ''
    const [skills, setSkills] = useState<Skill[]>([])
    const [categories, setCategories] = useState<Category[]>([])
    const [gaps, setGaps] = useState<GapsData | null>(null)
    const [loading, setLoading] = useState(true)
    const [showAddModal, setShowAddModal] = useState(false)
    const [newSkill, setNewSkill] = useState({ skill_name: '', category: 'general', xp: 0 })
    const [activeTab, setActiveTab] = useState<'tree' | 'matrix' | 'ai'>('tree')

    const userId = user?.id || 'current'
    const loadCancelledRef = useRef(false)

    useEffect(() => {
        if (!teamId) return
        loadCancelledRef.current = false
        loadData()
        return () => { loadCancelledRef.current = true }
    }, [userId, teamId])

    // ESC key closes the add skill modal
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowAddModal(false) }
        document.addEventListener('keydown', handler)
        return () => document.removeEventListener('keydown', handler)
    }, [])

    const loadData = async () => {
        setLoading(true)
        try {
            const [skillsData, catsData, gapsData] = await Promise.all([
                skillTreeApi.getUserSkills(userId, teamId),
                skillTreeApi.categories(),
                skillTreeApi.aiGaps(userId, teamId),
            ])
            if (loadCancelledRef.current) return
            setSkills(skillsData)
            setCategories(catsData)
            setGaps(gapsData)
        } catch (err) {
            if (loadCancelledRef.current) return
            if (process.env.NODE_ENV !== 'production') {
                console.error('[SkillTree] Failed to load data:', err)
            }
        } finally {
            if (!loadCancelledRef.current) setLoading(false)
        }
    }

    const handleAddSkill = async () => {
        if (!newSkill.skill_name.trim()) return
        try {
            await skillTreeApi.create({
                user_id: userId,
                skill_name: newSkill.skill_name,
                category: newSkill.category,
                xp: newSkill.xp,
            }, teamId)
            setShowAddModal(false)
            setNewSkill({ skill_name: '', category: 'general', xp: 0 })
            loadData()
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata oluştu')
        }
    }

    const handleGainXP = async (skill: Skill) => {
        try {
            const result = await skillTreeApi.gainXP({
                user_id: userId,
                skill_name: skill.skill_name,
                xp_amount: 50,
            }, teamId)
            if (result.leveled_up) {
                alert(`🎉 Seviye atladınız! ${result.old_level} → ${result.new_level}`)
            }
            loadData()
        } catch (err: any) {
            alert(err.response?.data?.detail || 'Hata oluştu')
        }
    }

    const handleDeleteSkill = async (skillId: number) => {
        try {
            await skillTreeApi.delete(String(skillId), teamId)
            loadData()
        } catch (err) {
            if (process.env.NODE_ENV !== 'production') {
                console.error('[SkillTree] Failed to delete skill:', err)
            }
        }
    }

    const getSkillsByCategory = () => {
        const grouped: Record<string, Skill[]> = {}
        for (const cat of categories) {
            grouped[cat.id] = skills.filter(s => s.category === cat.id)
        }
        return grouped
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Sparkles className="text-amber-500" size={28} />
                        Yetenek Ağacı
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Yeteneklerinizi takip edin ve seviye atlayın</p>
                </div>
                <button
                    onClick={() => setShowAddModal(true)}
                    className="px-4 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition flex items-center gap-2"
                >
                    <Plus size={16} />
                    Yeni Yetenek
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                            <Target className="text-blue-600 dark:text-blue-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Toplam Yetenek</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{skills.length}</p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                            <TrendingUp className="text-green-600 dark:text-green-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Ort. Seviye</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                        {skills.length > 0 ? (skills.reduce((sum, s) => sum + s.level, 0) / skills.length).toFixed(1) : '0'}
                    </p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                            <Star className="text-amber-600 dark:text-amber-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Toplam XP</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                        {skills.reduce((sum, s) => sum + s.xp, 0).toLocaleString()}
                    </p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-purple-50 dark:bg-purple-900/30 rounded-lg">
                            <Brain className="text-purple-600 dark:text-purple-400" size={20} />
                        </div>
                        <span className="text-sm text-slate-500 dark:text-slate-400">Tamamlanma</span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{gaps?.completeness_score ?? 0}%</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
                {[
                    { key: 'tree' as const, label: 'Yetenek Haritası' },
                    { key: 'matrix' as const, label: 'Kategori Matrisi' },
                    { key: 'ai' as const, label: 'AI Analiz' },
                ].map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                            activeTab === tab.key
                                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Skill Tree View */}
            {activeTab === 'tree' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {skills.map(skill => {
                        const cat = categories.find(c => c.id === skill.category)
                        const Icon = CATEGORY_ICONS[skill.category] || Star
                        const levelStart = XP_THRESHOLDS[skill.level] ?? 0
                        const levelEnd = XP_THRESHOLDS[skill.level + 1] ?? XP_THRESHOLDS[10]
                        const levelRange = levelEnd - levelStart
                        const xpInLevel = skill.xp - levelStart
                        const progress = skill.level >= 10
                            ? 100
                            : levelRange > 0
                                ? Math.min(100, Math.max(0, (xpInLevel / levelRange) * 100))
                                : 0
                        return (
                            <div key={skill.id} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 hover:shadow-lg transition group">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded-lg" style={{ backgroundColor: `${cat?.color}20` }}>
                                            <Icon size={20} style={{ color: cat?.color }} />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-slate-900 dark:text-white">{skill.skill_name}</h3>
                                            <p className="text-xs text-slate-400">{cat?.name || skill.category}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <span className="px-2 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-lg">
                                            Lv.{skill.level}
                                        </span>
                                        <button
                                            onClick={() => handleDeleteSkill(skill.id)}
                                            className="opacity-0 group-hover:opacity-100 p-1 text-red-400 hover:text-red-600 transition"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                </div>
                                {/* XP Bar */}
                                <div className="mb-2">
                                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                                        <span>{skill.xp} XP</span>
                                        <span>{skill.xp_to_next > 0 ? `${skill.xp_to_next} XP kaldı` : 'MAX'}</span>
                                    </div>
                                    <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div
                                            className="h-full rounded-full transition-all duration-500"
                                            style={{ width: `${progress}%`, backgroundColor: cat?.color || '#3b82f6' }}
                                        />
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleGainXP(skill)}
                                    className="w-full mt-2 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 transition"
                                >
                                    +50 XP Kazan
                                </button>
                            </div>
                        )
                    })}
                    {skills.length === 0 && (
                        <div className="col-span-full text-center py-16 text-slate-400">
                            <Sparkles size={48} className="mx-auto mb-4 opacity-50" />
                            <p>Henüz yetenek eklenmemiş. "Yeni Yetenek" butonuyla başlayın!</p>
                        </div>
                    )}
                </div>
            )}

            {/* Category Matrix View */}
            {activeTab === 'matrix' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {categories.map(cat => {
                        const catSkills = skills.filter(s => s.category === cat.id)
                        const Icon = CATEGORY_ICONS[cat.id] || Star
                        const avgLevel = catSkills.length > 0
                            ? (catSkills.reduce((s, sk) => s + sk.level, 0) / catSkills.length).toFixed(1)
                            : '0'
                        return (
                            <div key={cat.id} className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-200 dark:border-slate-700">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 rounded-xl" style={{ backgroundColor: `${cat.color}20` }}>
                                        <Icon size={22} style={{ color: cat.color }} />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-slate-900 dark:text-white">{cat.name}</h3>
                                        <p className="text-xs text-slate-400">{catSkills.length} yetenek | Ort. Lv.{avgLevel}</p>
                                    </div>
                                </div>
                                {catSkills.length > 0 ? (
                                    <div className="space-y-2">
                                        {catSkills.map(sk => (
                                            <div key={sk.id} className="flex items-center justify-between">
                                                <span className="text-sm text-slate-700 dark:text-slate-300">{sk.skill_name}</span>
                                                <div className="flex items-center gap-2">
                                                    {Array.from({ length: 10 }, (_, i) => (
                                                        <div
                                                            key={i}
                                                            className="w-2 h-2 rounded-full"
                                                            style={{
                                                                backgroundColor: i < sk.level ? cat.color : '#e2e8f0',
                                                            }}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-400 italic">Bu kategoride yetenek yok</p>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}

            {/* AI Analysis View */}
            {activeTab === 'ai' && gaps && (
                <div className="space-y-4">
                    {/* Strengths & Weaknesses */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl p-5">
                            <h3 className="font-semibold text-green-800 dark:text-green-300 mb-3">Güçlü Alanlar</h3>
                            {gaps.strength_areas.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {gaps.strength_areas.map(area => (
                                        <span key={area} className="px-3 py-1 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 text-sm rounded-lg">
                                            {categories.find(c => c.id === area)?.name || area}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-green-600 dark:text-green-400">Henüz Lv.7+ yetenek yok</p>
                            )}
                        </div>
                        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-5">
                            <h3 className="font-semibold text-red-800 dark:text-red-300 mb-3">Geliştirilmesi Gereken</h3>
                            {gaps.weakness_areas.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {gaps.weakness_areas.map(area => (
                                        <span key={area} className="px-3 py-1 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 text-sm rounded-lg">
                                            {categories.find(c => c.id === area)?.name || area}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-red-600 dark:text-red-400">Henüz Lv.3 altında yetenek yok</p>
                            )}
                        </div>
                    </div>

                    {/* Recommendations */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                        <h3 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                            <Brain size={20} className="text-purple-500" />
                            AI Önerileri
                        </h3>
                        {gaps.recommendations.length > 0 ? (
                            <div className="space-y-3">
                                {gaps.recommendations.map((rec, i) => (
                                    <div
                                        key={i}
                                        className={`p-4 rounded-xl border ${
                                            rec.severity === 'high'
                                                ? 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800'
                                                : 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800'
                                        }`}
                                    >
                                        <p className="text-sm text-slate-700 dark:text-slate-300">{rec.message}</p>
                                        {rec.suggested_skills && (
                                            <div className="flex gap-2 mt-2 flex-wrap">
                                                {rec.suggested_skills.map(s => (
                                                    <span key={s} className="px-2 py-0.5 bg-white dark:bg-slate-800 text-xs rounded-md border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300">
                                                        {s}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-green-600 dark:text-green-400">Harika! Tüm alanlarda yeterli seviyedesiniz.</p>
                        )}
                    </div>
                </div>
            )}

            {/* Add Skill Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAddModal(false)}>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Yeni Yetenek Ekle</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Yetenek Adı</label>
                                <input
                                    type="text"
                                    value={newSkill.skill_name}
                                    onChange={e => setNewSkill({ ...newSkill, skill_name: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                    placeholder="Örn: React, Python, Docker..."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Kategori</label>
                                <select
                                    value={newSkill.category}
                                    onChange={e => setNewSkill({ ...newSkill, category: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                >
                                    {categories.map(cat => (
                                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Başlangıç XP</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={newSkill.xp}
                                    onChange={e => setNewSkill({ ...newSkill, xp: parseInt(e.target.value) || 0 })}
                                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        </div>
                        <div className="flex gap-3 mt-6">
                            <button
                                onClick={() => setShowAddModal(false)}
                                className="flex-1 py-2 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                            >
                                İptal
                            </button>
                            <button
                                onClick={handleAddSkill}
                                className="flex-1 py-2 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition"
                            >
                                Ekle
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
