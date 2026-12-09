import { useCallback, useEffect, useState } from 'react';

import { reviewPage, type ReviewPage } from '../../api';

type Loaded =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'loaded'; page: ReviewPage };

/** The review page from the core. It is read after `flush`, so changes made
 * just before the screen opened are in it. Starting a review hands back the
 * new page, which replaces this one with `setPage`. */
export function useReviewPage(flush: () => Promise<boolean>) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    flush()
      .then(reviewPage)
      .then(
        (page) => {
          if (!cancelled) setLoaded({ state: 'loaded', page });
        },
        () => {
          if (!cancelled) setLoaded({ state: 'failed' });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [flush, attempt]);

  const reload = useCallback(() => {
    setLoaded({ state: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  const setPage = useCallback((page: ReviewPage) => {
    setLoaded({ state: 'loaded', page });
  }, []);

  return { ...loaded, reload, setPage };
}
