import { useCallback, useEffect, useState } from 'react';

type Loaded<T> =
  { state: 'loading' } | { state: 'failed' } | { state: 'loaded'; data: T };

/** What a screen shows from the core, read when the screen opens. `reload`
 * reads again, for "Prøv igen", and `set` takes the newer data a write
 * hands back. `read` must keep its identity between renders (a module
 * function or `useCallback`), because a new `read` reads again. */
export function useLoaded<T>(read: () => Promise<T>) {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    read().then(
      (data) => {
        if (!cancelled) setLoaded({ state: 'loaded', data });
      },
      () => {
        if (!cancelled) setLoaded({ state: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [read, attempt]);

  const reload = useCallback(() => {
    setLoaded({ state: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  const set = useCallback((data: T) => {
    setLoaded({ state: 'loaded', data });
  }, []);

  return { ...loaded, reload, set };
}
