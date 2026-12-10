import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';

import { studentHistory } from '../../api';
import { Button } from '../../components/Button';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import type { Saver } from '../../components/useSaver';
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
}: HistoryScreenProps) {
  const read = useCallback(
    () => flush().then(() => studentHistory(studentId)),
    [flush, studentId],
  );
  const loaded = useLoaded(read);

  // Escape goes back, from anywhere in the window. Not while a dialog is
  // open, and not from the settings menu or its button, where Escape
  // closes the menu.
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) {
        return;
      }
      const target = event.target;
      const inMenu =
        target instanceof Element &&
        target.closest('[popover], [popovertarget]') !== null;
      if (!inMenu) back.current();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        <Button icon={<ArrowLeft aria-hidden="true" />} onClick={onBack}>
          Tilbage
        </Button>
        {loaded.state === 'loaded' && (
          <HistoryActions
            history={loaded.data}
            flush={flush}
            saveOnce={saveOnce}
            onDeleted={onDeleted}
          />
        )}
      </div>
      {loaded.state === 'failed' && (
        <div className={styles.failed}>
          <h1 className={styles.title}>Elevens historik</h1>
          <ReadProblem
            message={CANNOT_READ}
            onRetry={loaded.reload}
            onUseAnotherFile={onUseAnotherFile}
          />
        </div>
      )}
      {loaded.state === 'loaded' && <HistoryView history={loaded.data} />}
    </div>
  );
}
