'use client'

import { useEffect, useState } from 'react'
import { usersApi } from '@/lib/api'

interface User {
    id: string
    full_name: string
    email: string
    role?: string
}

export default function TeamPage() {
    const [users, setUsers] = useState<User[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const data = await usersApi.list()
                setUsers(data)
            } catch (err) {
                console.error('Error fetching users:', err)
                setError('Kullanıcılar yüklenirken bir hata oluştu.')
            } finally {
                setLoading(false)
            }
        }
        fetchUsers()
    }, [])

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold">Takım</h1>
                <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">
                    + Üye Ekle
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center py-12">
                    <p className="text-muted-foreground">Yükleniyor...</p>
                </div>
            ) : error ? (
                <div className="bg-destructive/10 p-6 rounded-lg border border-destructive/20 text-destructive">
                    {error}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {users.length > 0 ? (
                        users.map((user) => (
                            <div key={user.id} className="bg-secondary/50 p-6 rounded-lg border border-border text-center">
                                <div className="w-16 h-16 bg-primary/20 rounded-full mx-auto mb-4 flex items-center justify-center">
                                    <span className="text-2xl">👤</span>
                                </div>
                                <h3 className="font-semibold">{user.full_name}</h3>
                                <p className="text-sm text-muted-foreground">{user.email}</p>
                                {user.role && (
                                    <span className="inline-block mt-2 px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
                                        {user.role}
                                    </span>
                                )}
                            </div>
                        ))
                    ) : (
                        <div className="col-span-full py-12 text-center text-muted-foreground">
                            Henüz takım üyesi bulunamadı.
                        </div>
                    )}
                </div>
            )}

            {/* Profil Analizi */}
            <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 p-6 rounded-lg border border-green-500/20">
                <h3 className="font-semibold mb-2">📊 Ekip Profil Analizi</h3>
                <p className="text-muted-foreground">
                    Ekip üyelerinin beceri ve performans analizleri burada görünecek.
                </p>
            </div>
        </div>
    )
}

