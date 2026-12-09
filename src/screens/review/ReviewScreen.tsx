import { Plus } from 'lucide-react';
import { useCallback, useId, useState } from 'react';

import { reviewPage } from '../../api';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { useLoaded } from '../../components/useLoaded';
import type { Saver } from '../../components/useSaver';
import type { ReviewMemory } from './reviewPlace';
import styles from './ReviewScreen.module.css';
import { ReviewView } from './ReviewView';
import { NO_STUDENTS_TO_REVIEW } from './reviewText';
import { StartReviewDialog } from './StartReviewDialog';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse gennemgangen fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface ReviewScreenProps {
  saver: Pick<Saver, 'save' | 'saveSoon' | 'flush'>;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  onLeave: (memory: ReviewMemory) => void;
  onUseAnotherFile: () => void;
}

/** "Gennemgang": the app's start screen (features/review.md). It shows the
 * latest review, ready to continue, or the way to start the first one. */
export function ReviewScreen({
  saver,
  memory,
  onLeave,
  onUseAnotherFile,
}: ReviewScreenProps) {
  const { flush } = saver;
  // Read after `flush`, so changes made just before the screen opened are
  // in it.
  const read = useCallback(() => flush().then(reviewPage), [flush]);
  const page = useLoaded(read);
  /** The start dialog, and whether something typed was still unsaved when
   * it opened. */
  const [starting, setStarting] = useState<{ unsaved: boolean } | null>(null);
  const noStudentsId = useId();

  if (page.state === 'loading') return null;
  if (page.state === 'failed') {
    return (
      <div className={styles.screen}>
        <h1 className={styles.title}>Gennemgang</h1>
        <div className={styles.problem}>
          <Notice tone="problem">
            <p>{CANNOT_READ}</p>
          </Notice>
          <div className={styles.actions}>
            <Button variant="primary" onClick={page.reload}>
              Prøv igen
            </Button>
            <Button onClick={onUseAnotherFile}>Brug en anden fil</Button>
          </div>
        </div>
      </div>
    );
  }

  const { latest, today, limits, canStart, earliestStartDate } = page.data;
  // What was typed in the current review is saved before a new review can
  // make it read-only.
  const openStart = () => {
    void saver.flush().then((saved) => {
      setStarting({ unsaved: !saved });
    });
  };
  return (
    <>
      {latest ? (
        <ReviewView
          key={latest.review.id}
          latest={latest}
          today={today}
          limits={limits}
          saver={saver}
          memory={memory}
          onLeave={onLeave}
          canStart={canStart}
          onStartNew={openStart}
        />
      ) : (
        <div className={styles.screen}>
          <h1 className={styles.title}>Gennemgang</h1>
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>Ingen gennemgange endnu</h2>
            <p className={styles.emptyHint}>
              Vælg Start ny gennemgang, når I er klar til at gennemgå eleverne.
            </p>
            <Button
              variant="primary"
              icon={<Plus aria-hidden="true" />}
              disabled={!canStart}
              aria-describedby={canStart ? undefined : noStudentsId}
              onClick={openStart}
            >
              Start ny gennemgang
            </Button>
            {!canStart && (
              <p id={noStudentsId} className={styles.emptyHint}>
                {NO_STUDENTS_TO_REVIEW}
              </p>
            )}
          </div>
        </div>
      )}
      {starting && (
        <StartReviewDialog
          today={today}
          earliest={earliestStartDate}
          replacesLatest={latest !== null}
          unsaved={starting.unsaved}
          save={saver.save}
          onStarted={page.set}
          onClose={() => {
            setStarting(null);
          }}
        />
      )}
    </>
  );
}
