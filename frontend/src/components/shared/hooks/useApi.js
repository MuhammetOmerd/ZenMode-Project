import { useState, useEffect } from 'react';

/**
 * Hook for fetching data from a single API endpoint
 */
export function useApi(fetcher) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            try {
                setLoading(true);
                setError(null);
                const result = await fetcher();
                if (!cancelled) {
                    setData(result);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || 'Bir hata oluştu');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        load();

        return () => {
            cancelled = true;
        };
    }, []);

    const refetch = async () => {
        try {
            setLoading(true);
            setError(null);
            const result = await fetcher();
            setData(result);
        } catch (err) {
            setError(err.message || 'Bir hata oluştu');
        } finally {
            setLoading(false);
        }
    };

    return { data, loading, error, refetch };
}

/**
 * Hook for fetching data from multiple API endpoints in parallel
 */
export function useMultiApi(fetchers) {
    const keys = Object.keys(fetchers);
    const initialData = {};
    keys.forEach(k => { initialData[k] = null; });

    const [data, setData] = useState(initialData);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;

        async function loadAll() {
            try {
                setLoading(true);
                setError(null);

                const results = await Promise.all(
                    keys.map(k => fetchers[k]())
                );

                if (!cancelled) {
                    const newData = {};
                    keys.forEach((k, i) => {
                        newData[k] = results[i];
                    });
                    setData(newData);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || 'Bir hata oluştu');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadAll();

        return () => {
            cancelled = true;
        };
    }, []);

    const refetch = async () => {
        try {
            setLoading(true);
            setError(null);
            const results = await Promise.all(
                keys.map(k => fetchers[k]())
            );
            const newData = {};
            keys.forEach((k, i) => {
                newData[k] = results[i];
            });
            setData(newData);
        } catch (err) {
            setError(err.message || 'Bir hata oluştu');
        } finally {
            setLoading(false);
        }
    };

    return { data, loading, error, refetch };
}
