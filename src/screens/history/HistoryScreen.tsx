import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';

import { studentHistory } from '../../api';
import { Button } from '../../components/Button';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import { HistoryView } from './HistoryView';
import styles from './HistoryScreen.module.css';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse elevens historik fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface HistoryScreenProps {
  studentId: number;
  flush: () => Promise<boolean>;
  /** Back to the screen the history was opened from. */
  onBack: () => void;
  onUseAnotherFile: () => void;
}

/** A student's history, read-only (features/overview-and-history.md). It
 * takes the place of the screen it was opened from until the user goes
 * back with "Tilbage" or Escape. It is read after waiting changes are
 * saved, so it shows what was just typed in the review. */
export function HistoryScreen({
  studentId,
  flush,
  onBack,
  onUseAnotherFile,
}: HistoryScreenProps) {
  const read = useCallback(
    () => flush().then(() => studentHistory(studentId)),
    [flush, studentId],
  );
  const loaded = useLoaded(read);
  const screenRef = useRef<HTMLDivElement>(null);

  // Escape goes back while the user is in the history. Not while a dialog
  // is open, and not from the header, where it closes the settings.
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
      const inHistory =
        target === document.body ||
        (target instanceof Node && screenRef.current?.contains(target));
      if (inHistory) back.current();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div ref={screenRef} className={styles.screen}>
      <div>
        <Button icon={<ArrowLeft aria-hidden="true" />} onClick={onBack}>
          Tilbage
        </Button>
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
