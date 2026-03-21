'use client'

import { useState, useEffect } from 'react';

export function useMultiApi<T extends Record<string, () => Promise<any>>>(fetchers: T) {
    type DataType = { [K in keyof T]: Awaited<ReturnType<T[K]>> | null };

    const keys = Object.keys(fetchers) as (keyof T)[];
    const initialData = {} as DataType;
    keys.forEach(k => { initialData[k] = null; });

    const [data, setData] = useState<DataType>(initialData);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        async function loadAll() {
            try {
                setLoading(true);
                setError(null);
                const results = await Promise.all(keys.map(k => fetchers[k]()));
                if (!cancelled) {
                    const newData = {} as DataType;
                    keys.forEach((k, i) => { newData[k] = results[i]; });
                    setData(newData);
                }
            } catch (err: any) {
                if (!cancelled) {
                    setError(err.message || 'Bir hata oluştu');
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadAll();
        return () => { cancelled = true; };
    }, []);

    const refetch = async () => {
        try {
            // No setLoading(true) — silent background refresh, no full-page spinner
            setError(null);
            const results = await Promise.all(keys.map(k => fetchers[k]()));
            const newData = {} as DataType;
            keys.forEach((k, i) => { newData[k] = results[i]; });
            setData(newData);
        } catch (err: any) {
            setError(err.message || 'Bir hata oluştu');
        } finally {
            setLoading(false);
        }
    };

    return { data, setData, loading, error, refetch };
}
