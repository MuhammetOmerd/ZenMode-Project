import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

// Generic GET hook
export function useApiGet<T>(key: string[], url: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: key,
        queryFn: async () => {
            const response = await api.get<T>(url)
            return response.data
        },
        ...options,
    })
}

// Generic POST hook
export function useApiPost<TData, TResponse>(
    url: string,
    options?: {
        onSuccess?: (data: TResponse) => void
        onError?: (error: unknown) => void
        invalidateKeys?: string[][]
    }
) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: TData) => {
            const response = await api.post<TResponse>(url, data)
            return response.data
        },
        onSuccess: (data) => {
            options?.invalidateKeys?.forEach((key) => {
                queryClient.invalidateQueries({ queryKey: key })
            })
            options?.onSuccess?.(data)
        },
        onError: options?.onError,
    })
}

// Generic PUT hook
export function useApiPut<TData, TResponse>(
    url: string,
    options?: {
        onSuccess?: (data: TResponse) => void
        invalidateKeys?: string[][]
    }
) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: TData) => {
            const response = await api.put<TResponse>(url, data)
            return response.data
        },
        onSuccess: (data) => {
            options?.invalidateKeys?.forEach((key) => {
                queryClient.invalidateQueries({ queryKey: key })
            })
            options?.onSuccess?.(data)
        },
    })
}

// Generic DELETE hook
export function useApiDelete(
    url: string,
    options?: {
        onSuccess?: () => void
        invalidateKeys?: string[][]
    }
) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async () => {
            await api.delete(url)
        },
        onSuccess: () => {
            options?.invalidateKeys?.forEach((key) => {
                queryClient.invalidateQueries({ queryKey: key })
            })
            options?.onSuccess?.()
        },
    })
}
