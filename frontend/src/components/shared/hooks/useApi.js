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
 * Hook for fetching data from multiple API endpoints in parallel.
 * Pass an optional `deps` array (like useEffect deps) to re-fetch when
 * values change — e.g. when `teamId` becomes available after mount.
 */
export function useMultiApi(fetchers, deps = []) {
    const keys = Object.keys(fetchers);
    const initialData = {};
    keys.forEach(k => { initialData[k] = null; });

    const [data, setData] = useState(initialData);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Keep a stable ref to the latest fetchers so the effect can call them
    // without needing to list every fetcher fn as a dep (which would cause
    // infinite re-render loops when callers create new arrow functions each render).
    const fetchersRef = { current: fetchers };
    fetchersRef.current = fetchers;

    useEffect(() => {
        let cancelled = false;

        async function loadAll() {
            try {
                setLoading(true);
                setError(null);

                const currentKeys = Object.keys(fetchersRef.current);
                const results = await Promise.all(
                    currentKeys.map(k => fetchersRef.current[k]())
                );

                if (!cancelled) {
                    const newData = {};
                    currentKeys.forEach((k, i) => {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);

    const refetch = async () => {
        try {
            setLoading(true);
            setError(null);
            const currentKeys = Object.keys(fetchersRef.current);
            const results = await Promise.all(
                currentKeys.map(k => fetchersRef.current[k]())
            );
            const newData = {};
            currentKeys.forEach((k, i) => {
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
