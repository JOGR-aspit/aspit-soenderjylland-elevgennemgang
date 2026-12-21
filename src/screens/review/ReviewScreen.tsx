import { useCallback, useRef } from 'react';

import { listStaff, reviewPage } from '../../api';
import { EmptyState } from '../../components/EmptyState';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import type { Saver } from '../../components/useSaver';
import type { ReviewMemory } from './reviewPlace';
import styles from './ReviewScreen.module.css';
import { ReviewView } from './ReviewView';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse eleverne og deres vurderinger fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface ReviewScreenProps {
  saver: Pick<Saver, 'save' | 'saveSoon' | 'saveOnce' | 'flush'>;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  /** The student chosen on Handlinger, to open with the cursor in their
   * first action point. */
  openAt: number | null;
  /** False when focus stays where the shell put it as the screen opens,
   * as on the settings button back from the staff list. */
  takesFocus: boolean;
  onLeave: (memory: ReviewMemory) => void;
  onShowHistory: (studentId: number) => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Gennemgang": the app's start screen (features/review.md,
 * features/individual-reviews.md). It shows every current student with
 * their latest vurdering, ready to start a new one, without starting
 * anything first. */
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

  if (loaded.state === 'loading') return null;
  if (loaded.state === 'loaded' && loaded.data.page.list.students.length > 0) {
    return (
      <ReviewView
        headingRef={headingRef}
        page={loaded.data.page}
        staff={loaded.data.staff}
        saver={saver}
        memory={memory}
        openAt={openAt}
        takesFocus={takesFocus}
        onLeave={onLeave}
        onShowHistory={onShowHistory}
      />
    );
  }
  return (
    <div className={styles.screen}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Gennemgang
      </h1>
      {loaded.state === 'failed' ? (
        <ReadProblem
          path={filePath}
          message={CANNOT_READ}
          failures={loaded.failures}
          onRetry={loaded.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      ) : (
        <EmptyState
          title="Der er ingen elever at gennemgå"
          hint="Tilføj elever under Elever."
        />
      )}
    </div>
  );
}
