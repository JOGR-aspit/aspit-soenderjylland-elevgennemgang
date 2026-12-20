import { Plus } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';

import { listStaff, reviewPage } from '../../api';
import { Button } from '../../components/Button';
import { EmptyNote, EmptyState } from '../../components/EmptyState';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import type { Saver } from '../../components/useSaver';
import type { ReviewMemory, StudentInReview } from './reviewPlace';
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
  /** The student chosen on Handlinger, to open with the cursor in their
   * first action point. */
  openAt: StudentInReview | null;
  /** False when focus stays where the shell put it as the screen opens,
   * as on the settings button back from the staff list. */
  takesFocus: boolean;
  onLeave: (memory: ReviewMemory) => void;
  onShowHistory: (studentId: number) => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Gennemgang": the app's start screen (features/review.md). It shows the
 * latest review, ready to continue, or the way to start the first one. */
export function ReviewScreen({
  saver,
  memory,
  openAt,
  takesFocus,
  onLeave,
  onShowHistory,
  onUseAnotherFile,
  filePath,
}: ReviewScreenProps) {
  const { flush } = saver;
  // Read after `flush`, so changes made just before the screen opened are
  // in it. The staff are read with the page for the chips of each
  // student's Fokus.
  const read = useCallback(
    () =>
      flush()
        .then(() => Promise.all([reviewPage(), listStaff()]))
        .then(([page, staff]) => ({ page, staff })),
    [flush],
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const loaded = useLoaded(read, headingRef);
  /** The start dialog, and whether something typed was still unsaved when
   * it opened. */
  const [starting, setStarting] = useState<{ unsaved: boolean } | null>(null);
  /** Whether the review shown takes the cursor as it opens: as the shell
   * says for the review the screen opens at, always for one started here,
   * whose first student gets the cursor in the Trivsel text. */
  const [opensWithFocus, setOpensWithFocus] = useState(takesFocus);
  const noStudentsId = useId();

  if (loaded.state === 'loading') return null;
  if (loaded.state === 'failed') {
    return (
      <div className={styles.screen}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          Gennemgang
        </h1>
        <ReadProblem
          path={filePath}
          message={CANNOT_READ}
          failures={loaded.failures}
          onRetry={loaded.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      </div>
    );
  }

  const { page, staff } = loaded.data;
  const { latest, today, limits, canStart, earliestStartDate } = page;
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
          headingRef={headingRef}
          latest={latest}
          staff={staff}
          today={today}
          limits={limits}
          saver={saver}
          memory={memory}
          openAt={openAt}
          takesFocus={opensWithFocus}
          onLeave={onLeave}
          onShowHistory={onShowHistory}
          canStart={canStart}
          onStartNew={openStart}
        />
      ) : (
        <div className={styles.screen}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
            Gennemgang
          </h1>
          <EmptyState
            title="Ingen gennemgange endnu"
            hint="Vælg Start ny gennemgang, når I er klar til at gennemgå eleverne."
          >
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
              <EmptyNote id={noStudentsId}>{NO_STUDENTS_TO_REVIEW}</EmptyNote>
            )}
          </EmptyState>
        </div>
      )}
      {starting && (
        <StartReviewDialog
          today={today}
          earliest={earliestStartDate}
          replacesLatest={latest !== null}
          unsaved={starting.unsaved}
          save={saver.save}
          onStarted={(started) => {
            setOpensWithFocus(true);
            loaded.set({ page: started, staff });
          }}
          onClose={() => {
            setStarting(null);
          }}
        />
      )}
    </>
  );
}
