import { useId } from 'react';

import type { PreviousEntry } from '../../api';
import { ColourOnDate, EntryText } from '../../components/PastEntry';
import styles from './PreviousEntryPanel.module.css';

/** The student's most recent entry from an earlier review, read-only
 * (DESIGN.md Previous Entry). */
export function PreviousEntryPanel({
  previous,
}: {
  previous: PreviousEntry | null;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={styles.panel}>
      <h3 id={titleId} className={styles.title}>
        Forrige vurdering
      </h3>
      {previous ? (
        <>
          <ColourOnDate colour={previous.colour} heldOn={previous.heldOn} />
          <EntryText entry={previous} headingLevel={4} />
        </>
      ) : (
        <p className={styles.none}>Ingen tidligere gennemgang</p>
      )}
    </section>
  );
}
