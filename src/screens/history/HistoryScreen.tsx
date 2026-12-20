import { ArrowLeft } from 'lucide-react';
import { useCallback } from 'react';

import { listStaff, studentHistory } from '../../api';
import { Button } from '../../components/Button';
import { ReadProblem } from '../../components/ReadProblem';
import { useFocusOnChange } from '../../components/useFocusOnChange';
import { useLoaded } from '../../components/useLoaded';
import type { Saver } from '../../components/useSaver';
import { useWindowKeys } from '../../components/useWindowKeys';
import { HistoryActions } from './HistoryActions';
import { HistoryView } from './HistoryView';
import styles from './HistoryScreen.module.css';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse elevens historik fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface HistoryScreenProps {
  studentId: number;
  flush: Saver['flush'];
  saveOnce: Saver['saveOnce'];
  /** Back to the screen the history was opened from. */
  onBack: () => void;
  /** The student is deleted; the history can no longer be shown. */
  onDeleted: () => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** A student's history, read-only (features/overview-and-history.md). It
 * takes the place of the screen it was opened from until the user goes
 * back with "Tilbage" or Escape. It is read after waiting changes are
 * saved, so it shows what was just typed in the review. */
export function HistoryScreen({
  studentId,
  flush,
  saveOnce,
  onBack,
  onDeleted,
  onUseAnotherFile,
  filePath,
}: HistoryScreenProps) {
  // The staff are read with the history for the chips of the student's
  // Fokus.
  const read = useCallback(
    () =>
      flush()
        .then(() => Promise.all([studentHistory(studentId), listStaff()]))
        .then(([history, staff]) => ({ history, staff })),
    [flush, studentId],
  );
  const loaded = useLoaded(read);
  // The history takes the place of the screen it was opened from, so its
  // heading takes focus, here the problem's heading when the read fails.
  // The student's name takes it in `HistoryView`.
  const failedRef = useFocusOnChange<HTMLHeadingElement>(loaded.state);

  // Escape goes back, from anywhere in the window. Not while a dialog is
  // open, and not from the settings menu or its button, where Escape
  // closes the menu.
  useWindowKeys((event) => {
    if (event.key !== 'Escape') return;
    const target = event.target;
    const inMenu =
      target instanceof Element &&
      target.closest('[popover], [popovertarget]') !== null;
    if (!inMenu) onBack();
  });

  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        <Button icon={<ArrowLeft aria-hidden="true" />} onClick={onBack}>
          Tilbage
        </Button>
        {loaded.state === 'loaded' && (
          <HistoryActions
            history={loaded.data.history}
            staff={loaded.data.staff}
            flush={flush}
            saveOnce={saveOnce}
            onDeleted={onDeleted}
          />
        )}
      </div>
      {loaded.state === 'failed' && (
        <div className={styles.failed}>
          <h1 ref={failedRef} tabIndex={-1} className={styles.title}>
            Elevens historik
          </h1>
          <ReadProblem
            path={filePath}
            message={CANNOT_READ}
            failures={loaded.failures}
            onRetry={loaded.reload}
            onUseAnotherFile={onUseAnotherFile}
          />
        </div>
      )}
      {loaded.state === 'loaded' && (
        <HistoryView history={loaded.data.history} staff={loaded.data.staff} />
      )}
    </div>
  );
}
