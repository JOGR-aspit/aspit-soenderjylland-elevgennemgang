import { useId } from 'react';

import type { PreviousEntry } from '../../api';
import { StatusSwatch } from '../../components/StatusSwatch';
import { longDate } from '../../text/dates';
import styles from './PreviousEntryPanel.module.css';
import { COLOUR_NAMES, swatchLabel } from '../../text/colours';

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
          <p className={styles.when}>
            <StatusSwatch
              colour={previous.colour}
              label={swatchLabel(previous.colour, previous.heldOn)}
            />
            <span>
              {longDate(previous.heldOn)}
              {previous.colour && ` · ${COLOUR_NAMES[previous.colour]}`}
            </span>
          </p>
          {previous.summary && (
            <p className={styles.summary}>{previous.summary}</p>
          )}
          <div className={styles.actionPoints}>
            <h4 className={styles.subtitle}>Handlinger</h4>
            {previous.actionPoints.length > 0 ? (
              <ul className={styles.list}>
                {previous.actionPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.none}>Ingen handlinger</p>
            )}
          </div>
        </>
      ) : (
        <p className={styles.none}>Ingen tidligere gennemgang</p>
      )}
    </section>
  );
}
