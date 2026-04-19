'use client'

import { useState } from 'react'
import {
    FileText, FileJson, FileSpreadsheet, Download, Check,
    Loader2, Clock, Trash2,
} from 'lucide-react'
import { exportApi } from '@/lib/api'
import { useWorkspaceStore } from '@/stores/workspace-store'

interface ExportHistory {
    id: string
    type: string
    label: string
    filename: string
    exportedAt: string
}

function downloadBlob(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
}

function getHistory(): ExportHistory[] {
    try {
        return JSON.parse(localStorage.getItem('zenteam-export-history') || '[]')
    } catch {
        return []
    }
}

function addToHistory(item: Omit<ExportHistory, 'id' | 'exportedAt'>) {
    const history = getHistory()
    const newItem: ExportHistory = {
        ...item,
        id: Math.random().toString(36).slice(2),
        exportedAt: new Date().toISOString(),
    }
    const updated = [newItem, ...history].slice(0, 5)
    localStorage.setItem('zenteam-export-history', JSON.stringify(updated))
    return updated
}

export default function ExportPage() {
    const { activeWorkspace } = useWorkspaceStore()
    const teamId = activeWorkspace?.id ?? ''
    const [loading, setLoading] = useState<string | null>(null)
    const [done, setDone] = useState<string | null>(null)
    const [history, setHistory] = useState<ExportHistory[]>(getHistory)

    const triggerExport = async (type: 'txt' | 'json' | 'csv') => {
        setLoading(type)
        setDone(null)
        try {
            const now = new Date()
            const dateStr = now.toISOString().slice(0, 10)
            let filename = ''
            let mime = ''
            let content = ''

            if (type === 'txt') {
                content = await exportApi.dashboard(teamId)
                filename = `zenteam-rapor-${dateStr}.txt`
                mime = 'text/plain;charset=utf-8'
            } else if (type === 'json') {
                const data = await exportApi.json(teamId)
                content = JSON.stringify(data, null, 2)
                filename = `zenteam-data-${dateStr}.json`
                mime = 'application/json'
            } else {
                content = await exportApi.csv(teamId)
                filename = `zenteam-gorevler-${dateStr}.csv`
                mime = 'text/csv;charset=utf-8'
            }

            downloadBlob(content, filename, mime)

            const updated = addToHistory({
                type,
                label: type === 'txt' ? 'TXT Rapor' : type === 'json' ? 'JSON Data' : 'CSV (Excel)',
                filename,
            })
            setHistory(updated)
            setDone(type)
            setTimeout(() => setDone(null), 2500)
        } catch {
            // silently fail — API might not be connected
        } finally {
            setLoading(null)
        }
    }

    const clearHistory = () => {
        localStorage.removeItem('zenteam-export-history')
        setHistory([])
    }

    const EXPORTS = [
        {
            type: 'txt' as const,
            icon: FileText,
            label: 'TXT Rapor',
            desc: 'Görev özeti, sağlık ve risk verisini metin olarak indir',
            color: 'text-blue-600',
            bg: 'bg-blue-50 border-blue-200',
            btnColor: 'bg-blue-600 hover:bg-blue-500',
        },
        {
            type: 'json' as const,
            icon: FileJson,
            label: 'JSON Verisi',
            desc: 'Tüm proje verisini ham JSON formatında dışa aktar',
            color: 'text-violet-600',
            bg: 'bg-violet-50 border-violet-200',
            btnColor: 'bg-violet-600 hover:bg-violet-500',
        },
        {
            type: 'csv' as const,
            icon: FileSpreadsheet,
            label: 'CSV (Excel)',
            desc: 'Görev listesini Excel\'de açılabilir CSV olarak indir',
            color: 'text-emerald-600',
            bg: 'bg-emerald-50 border-emerald-200',
            btnColor: 'bg-emerald-600 hover:bg-emerald-500',
        },
    ]

    return (
        <div className="max-w-2xl space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Veri Dışa Aktarım</h1>
                <p className="text-slate-500 text-sm mt-0.5">
                    Proje verilerini farklı formatlarda indirin
                </p>
            </div>

            {/* Export cards */}
            <div className="space-y-3">
                {EXPORTS.map((exp) => (
                    <div
                        key={exp.type}
                        className={`flex items-center gap-5 p-5 rounded-2xl border ${exp.bg}`}
                    >
                        <div className="w-11 h-11 rounded-xl bg-white border border-current/10 flex items-center justify-center shrink-0">
                            <exp.icon size={22} className={exp.color} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="text-sm font-semibold text-slate-900">{exp.label}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">{exp.desc}</p>
                        </div>
                        <button
                            onClick={() => triggerExport(exp.type)}
                            disabled={loading !== null}
                            className={`flex items-center gap-2 px-4 py-2 ${exp.btnColor} text-white rounded-xl text-sm font-medium transition-all disabled:opacity-60 shrink-0`}
                        >
                            {loading === exp.type ? (
                                <Loader2 size={14} className="animate-spin" />
                            ) : done === exp.type ? (
                                <><Check size={14} /> İndirildi</>
                            ) : (
                                <><Download size={14} /> İndir</>
                            )}
                        </button>
                    </div>
                ))}
            </div>

            {/* History */}
            <div className="bg-secondary/50 rounded-2xl border border-border p-5">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                        <Clock size={14} className="text-slate-500" />
                        <h3 className="text-sm font-semibold text-slate-900">Son Dışa Aktarımlar</h3>
                    </div>
                    {history.length > 0 && (
                        <button
                            onClick={clearHistory}
                            className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-500 transition-colors"
                        >
                            <Trash2 size={11} /> Temizle
                        </button>
                    )}
                </div>

                {history.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                        Henüz dışa aktarım yapılmadı
                    </p>
                ) : (
                    <div className="space-y-2">
                        {history.map((h) => (
                            <div
                                key={h.id}
                                className="flex items-center justify-between py-2 px-3 bg-slate-50 rounded-xl border border-slate-100"
                            >
                                <div>
                                    <p className="text-xs font-medium text-slate-700">{h.filename}</p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        {new Date(h.exportedAt).toLocaleString('tr-TR')}
                                    </p>
                                </div>
                                <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full border border-slate-200 uppercase font-semibold">
                                    {h.type}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
