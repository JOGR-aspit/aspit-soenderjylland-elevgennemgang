import { useCallback, useState } from 'react';

import { onBackupProblem, type BackupProblem } from '../api';
import { useListener } from '../components/useListener';

/** The backup problem to warn about (features/gdpr.md): the one that came
 * with the opened file, then the latest one the core reports during a
 * change, until the user hides it. */
export function useBackupProblem(atOpen: BackupProblem | null) {
  const [problem, setProblem] = useState(atOpen);
  const listen = useCallback(() => onBackupProblem(setProblem), []);
  useListener(listen);
  const hide = useCallback(() => {
    setProblem(null);
  }, []);
  return { problem, hide };
}
