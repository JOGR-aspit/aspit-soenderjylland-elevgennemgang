import { useState } from 'react';

import type { CursorStart } from './EntryEditor';

/** Where the cursor starts for the student the review screen opens at,
 * `first`: in the first action point of the student chosen on Handlinger
 * (`chosen`) to correct them, or nowhere when the shell put focus elsewhere
 * (`takesFocus` false). Every student opened after that, and every
 * vurdering started, gets it where they start: in the Trivsel text, or on
 * "Start ny vurdering" without the editor. */
export function useCursorStart(
  first: number | undefined,
  chosen: number | null,
  takesFocus: boolean,
) {
  const [opening, setOpening] = useState<{
    studentId: number | undefined;
    cursor: CursorStart;
  } | null>(() => {
    if (chosen !== null && chosen === first) {
      return { studentId: chosen, cursor: 'actionPoints' };
    }
    return takesFocus ? null : { studentId: first, cursor: 'none' };
  });

  return {
    cursorIn: (studentId: number): CursorStart =>
      opening?.studentId === studentId ? opening.cursor : 'wellbeing',
    /** From now on the cursor goes where each student starts. */
    clear: () => {
      setOpening(null);
    },
  };
}
