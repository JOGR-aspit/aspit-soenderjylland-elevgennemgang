import { Plus } from 'lucide-react';
import { useId, useState } from 'react';

import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import type { Saver } from '../../components/useSaver';
import type { ReviewPlace } from './reviewPlace';
import styles from './ReviewScreen.module.css';
import { ReviewView } from './ReviewView';
import { StartReviewDialog } from './StartReviewDialog';
import { useReviewPage } from './useReviewPage';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse gennemgangen fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface ReviewScreenProps {
  saver: Pick<Saver, 'save' | 'saveSoon' | 'flush'>;
  /** The student who was open when the user last left the screen. */
  place: ReviewPlace | null;
  onPlaceChange: (place: ReviewPlace) => void;
  onUseAnotherFile: () => void;
}

/** "Gennemgang": the app's start screen (features/review.md). It shows the
 * latest review, ready to continue, or the way to start the first one. */
export function ReviewScreen({
  saver,
  place,
  onPlaceChange,
  onUseAnotherFile,
}: ReviewScreenProps) {
  const page = useReviewPage(saver.flush);
  const [starting, setStarting] = useState(false);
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

  const { latest, today, limits, canStart, earliestStartDate } = page.page;
  const openStart = () => {
    setStarting(true);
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
          place={place}
          onPlaceChange={onPlaceChange}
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
                Der er ingen elever at gennemgå. Tilføj elever under Elever.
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
          save={saver.save}
          onStarted={page.setPage}
          onClose={() => {
            setStarting(false);
          }}
        />
      )}
    </>
  );
}
