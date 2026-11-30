import { useEffect, useRef, useState } from 'react';

import { store } from './store';

/**
 * Load something from the store and reload it whenever bookings change.
 * `key` must change whenever `load` should be re-run with new inputs.
 */
export function useStoreQuery<T>(load: () => Promise<T>, key = '') {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let alive = true;
    const refresh = () =>
      loadRef
        .current()
        .then((d) => {
          if (!alive) return;
          setData(d);
          setError(null);
          setLoaded(true);
        })
        .catch((e: unknown) => alive && setError(String((e as Error)?.message ?? e)));
    refresh();
    const unsub = store.subscribe(refresh);
    // Light polling as a safety net if realtime is not enabled on the table.
    const timer = setInterval(refresh, 15000);
    return () => {
      alive = false;
      unsub();
      clearInterval(timer);
    };
  }, [key, tick]);

  return { data, error, loaded, refresh: () => setTick((n) => n + 1) };
}
