import { useCallback } from 'react';

import { onWindowClose } from '../api';
import { useListener } from '../components/useListener';

/** Lets the window close once `flush` has saved every change. If something
 * cannot be saved, the window stays open and `onNotSaved` is called, so
 * the shell can ask what to do (features/review.md Saving). Without the
 * listener the window closes as usual. `onNotSaved` must keep its identity
 * between renders (`useCallback`), or the listener is added anew on every
 * render. */
export function useCloseWhenSaved(
  flush: () => Promise<boolean>,
  onNotSaved: () => void,
) {
  const listen = useCallback(
    () =>
      onWindowClose(async () => {
        if (await flush()) return true;
        onNotSaved();
        return false;
      }),
    [flush, onNotSaved],
  );
  useListener(listen);
}
