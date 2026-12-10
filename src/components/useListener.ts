import { useEffect } from 'react';

/** Listens with `listen` while the component is mounted, and stops when it
 * unmounts or `listen` changes. `listen` gives the function that stops
 * listening once the listener is in place, which can be after the
 * component has gone. A listener that cannot start is left out: what the
 * window hears this way is never needed for the work to go on. `listen`
 * must keep its identity between renders (`useCallback`). */
export function useListener(listen: () => Promise<() => void>) {
  useEffect(() => {
    let stopListening: (() => void) | undefined;
    let ended = false;
    listen().then(
      (stop) => {
        if (ended) stop();
        else stopListening = stop;
      },
      () => undefined,
    );
    return () => {
      ended = true;
      stopListening?.();
    };
  }, [listen]);
}
