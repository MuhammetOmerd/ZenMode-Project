'use client'

import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/auth-store'
import { authApi } from '@/lib/api'
import { useToast } from '@/components/ui/toast'

export function useAuth() {
    const router = useRouter()
    const { user, token, isAuthenticated, setAuth, logout: storeLogout } = useAuthStore()

    const login = async (email: string, password: string) => {
        const tokenResponse = await authApi.login(email, password)
        localStorage.setItem('token', tokenResponse.access_token)
        const userData = await authApi.me()
        setAuth(tokenResponse.access_token, userData)
        return userData
    }

    const register = async (data: { email: string; password: string; full_name: string }) => {
        const newUser = await authApi.register(data)
        // Auto login after register
        await login(data.email, data.password)
        return newUser
    }

    const logout = () => {
        storeLogout()
        router.push('/login')
    }

    return {
        user,
        token,
        isAuthenticated,
        login,
        register,
        logout,
    }
}
