import { useCallback, useEffect, useState } from 'react';

import { listStudents, type StudentList } from '../../api';

type Loaded =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'loaded'; list: StudentList };

/** The student list from the core. Saves hand back the new list, which
 * replaces this one with `setList`. */
export function useStudentList() {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listStudents().then(
      (list) => {
        if (!cancelled) setLoaded({ state: 'loaded', list });
      },
      () => {
        if (!cancelled) setLoaded({ state: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setLoaded({ state: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  const setList = useCallback((list: StudentList) => {
    setLoaded({ state: 'loaded', list });
  }, []);

  return { ...loaded, reload, setList };
}
