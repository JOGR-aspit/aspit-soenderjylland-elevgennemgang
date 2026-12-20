import { useState } from 'react';

import { setFocus, type LatestReview } from '../../api';
import type { Saver } from '../../components/useSaver';

/** Each participant's Fokus while the review screen is open, and whether
 * the current student's picker is open (features/staff.md). Fokus is the
 * student's current state, so a change is saved at once, keyed by the
 * student; what was ticked shows straight away and lives here, as typed
 * text does. */
export function useStudentFocus(
  latest: LatestReview,
  saver: Pick<Saver, 'save'>,
) {
  const [focus, setFocusOf] = useState<ReadonlyMap<number, number[]>>(
    () => new Map(latest.entries.map((each) => [each.studentId, each.focus])),
  );
  const [choosing, setChoosing] = useState(false);

  return {
    focusOf: (studentId: number): number[] => focus.get(studentId) ?? [],
    change: (studentId: number, staffIds: number[]) => {
      setFocusOf((all) => new Map(all).set(studentId, staffIds));
      void saver.save(
        () => setFocus(studentId, staffIds),
        `focus ${String(studentId)}`,
      );
    },
    choosing,
    choose: () => {
      setChoosing(true);
    },
    close: () => {
      setChoosing(false);
    },
  };
}
