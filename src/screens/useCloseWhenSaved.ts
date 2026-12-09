import { useEffect } from 'react';

import { onWindowClose } from '../api';

/** Lets the window close once `flush` has saved every change. If something
 * cannot be saved, the window stays open and `onNotSaved` is called, so
 * the shell can ask what to do (features/review.md Saving). `onNotSaved`
 * must keep its identity between renders (`useCallback`), or the listener
 * is added anew on every render. */
export function useCloseWhenSaved(
  flush: () => Promise<boolean>,
  onNotSaved: () => void,
) {
  useEffect(() => {
    let stopListening: (() => void) | undefined;
    let ended = false;
    onWindowClose(async () => {
      if (await flush()) return true;
      onNotSaved();
      return false;
    }).then(
      (stop) => {
        if (ended) stop();
        else stopListening = stop;
      },
      // Without the listener the window closes as usual; nothing to show.
      () => undefined,
    );
    return () => {
      ended = true;
      stopListening?.();
    };
  }, [flush, onNotSaved]);
}
