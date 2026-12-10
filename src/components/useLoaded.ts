import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

type Loaded<T> =
  | { state: 'loading' }
  /** `failures` counts the reads that failed in a row, for `ReadProblem`. */
  | { state: 'failed'; failures: number }
  | { state: 'loaded'; data: T };

/** What a screen shows from the core, read when the screen opens. `reload`
 * reads again, for "Prøv igen", and `set` takes the newer data a write
 * hands back. `read` must keep its identity between renders (a module
 * function or `useCallback`), because a new `read` reads again.
 *
 * "Prøv igen" leaves the problem on screen while it reads, so focus stays
 * on the button if the read fails again. When the data takes the problem's
 * place, the button is gone, and focus goes to `heading`, the screen's
 * heading with `tabIndex={-1}`, unless the new content took it already (the
 * row the user returns to, a field with `autoFocus`) or the user moved it
 * while the read ran. */
export function useLoaded<T>(
  read: () => Promise<T>,
  heading?: RefObject<HTMLHeadingElement | null>,
) {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const retrying = useRef(false);

  useEffect(() => {
    let cancelled = false;
    read().then(
      (data) => {
        if (!cancelled) setLoaded({ state: 'loaded', data });
      },
      () => {
        if (cancelled) return;
        setLoaded((now) => ({
          state: 'failed',
          failures: now.state === 'failed' ? now.failures + 1 : 1,
        }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [read, attempt]);

  useEffect(() => {
    if (loaded.state !== 'loaded' || !retrying.current) return;
    retrying.current = false;
    const focused = document.activeElement;
    if (focused === null || focused === document.body) {
      heading?.current?.focus();
    }
  }, [loaded, heading]);

  const reload = useCallback(() => {
    retrying.current = true;
    setAttempt((count) => count + 1);
  }, []);

  const set = useCallback((data: T) => {
    setLoaded({ state: 'loaded', data });
  }, []);

  return { ...loaded, reload, set };
}
