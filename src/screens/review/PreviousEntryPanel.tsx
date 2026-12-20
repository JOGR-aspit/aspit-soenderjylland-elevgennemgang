import { useId } from 'react';

import type { PreviousEntry, StaffMember } from '../../api';
import { EntryDate, EntryText } from '../../components/PastEntry';
import { chosenStaff } from '../staff/chosenStaff';
import styles from './PreviousEntryPanel.module.css';

/** The student's most recent entry from an earlier review, read-only
 * (DESIGN.md Previous Entry). */
export function PreviousEntryPanel({
  previous,
  staff,
}: {
  previous: PreviousEntry | null;
  /** Every staff member, for the chips of the responsible staff. */
  staff: readonly StaffMember[];
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.panel}>
      <h3 id={titleId} className={styles.title}>
        Forrige vurdering
      </h3>
      {previous ? (
        <>
          <EntryDate heldOn={previous.heldOn} />
          <EntryText
            entry={previous}
            heldOn={previous.heldOn}
            headingLevel={4}
            responsible={(point) => chosenStaff(staff, point.staff)}
          />
        </>
      ) : (
        <p className={styles.none}>Ingen tidligere gennemgang</p>
      )}
    </section>
  );
}
