import { useState } from 'react';

import type { LatestReview } from '../../api';
import type { Saver } from '../../components/useSaver';
import { useFocusEdits } from '../staff/useFocusEdits';

/** Each participant's Fokus while the review screen is open, and whether
 * the current student's picker is open (features/staff.md). */
export function useStudentFocus(
  latest: LatestReview,
  saver: Pick<Saver, 'save'>,
) {
  const edits = useFocusEdits(saver.save);
  const [choosing, setChoosing] = useState(false);

  return {
    focusOf: (studentId: number) =>
      edits.focusOf(
        studentId,
        latest.entries.find((each) => each.studentId === studentId)?.focus ??
          [],
      ),
    change: edits.change,
    choosing,
    choose: () => {
      setChoosing(true);
    },
    close: () => {
      setChoosing(false);
    },
  };
}
