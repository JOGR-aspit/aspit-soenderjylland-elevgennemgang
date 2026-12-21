import { useId, type ReactNode } from 'react';

import type { DatedEntry, StaffMember } from '../../api';
import { EntryDate, EntryText } from '../../components/PastEntry';
import { chosenStaff } from '../staff/chosenStaff';
import styles from './PastEntryPanel.module.css';

interface PastEntryPanelProps {
  /** "Seneste vurdering" without the editor, "Forrige vurdering" beside
   * it. */
  title: string;
  entry: DatedEntry | null;
  /** What it says without a vurdering. */
  none: string;
  /** Every staff member, for the chips of the responsible staff. */
  staff: readonly StaffMember[];
  /** A button in the title row, such as "Redigér vurdering". */
  action?: ReactNode;
}

/** A student's stored vurdering, read-only (DESIGN.md Previous Entry). */
export function PastEntryPanel({
  title,
  entry,
  none,
  staff,
  action,
}: PastEntryPanelProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.panel}>
      <div className={styles.titleRow}>
        <h3 id={titleId} className={styles.title}>
          {title}
        </h3>
        {action}
      </div>
      {entry ? (
        <>
          <EntryDate heldOn={entry.heldOn} />
          <EntryText
            entry={entry}
            heldOn={entry.heldOn}
            headingLevel={4}
            responsible={(point) => chosenStaff(staff, point.staff)}
          />
        </>
      ) : (
        <p className={styles.none}>{none}</p>
      )}
    </section>
  );
}
