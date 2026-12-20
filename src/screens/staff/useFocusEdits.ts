import { useState } from 'react';

import { setFocus } from '../../api';
import type { Save } from '../../components/useSaver';

/** The Fokus ticked while a screen is open, on top of what the core sent
 * (features/staff.md). Fokus is the student's current state, so each tick
 * is saved at once, keyed by the student, as the student's whole Fokus.
 * What was ticked lives here, as typed text does, so no write's answer
 * can undo it on screen. Elever and the review screen share it, so their
 * writes share the key and a newer one replaces a failed one. */
export function useFocusEdits(save: Save) {
  const [edits, setEdits] = useState<ReadonlyMap<number, readonly number[]>>(
    () => new Map(),
  );

  return {
    /** What was ticked here for the student, else `stored`, what the core
     * sent. */
    focusOf: (studentId: number, stored: readonly number[]) =>
      edits.get(studentId) ?? stored,
    change: (studentId: number, staffIds: number[]) => {
      setEdits((all) => new Map(all).set(studentId, staffIds));
      void save(
        () => setFocus(studentId, staffIds),
        `focus ${String(studentId)}`,
      );
    },
  };
}
