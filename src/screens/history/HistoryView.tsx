import { useRef, useState } from 'react';

import type { History, Student } from '../../api';
import { ColourStrip } from '../../components/ColourStrip';
import { ColourOnDate, EntryText } from '../../components/PastEntry';
import { useFocusOnChange } from '../../components/useFocusOnChange';
import { semesterTitle } from '../../text/semesters';
import { STARTS_LATER, formerSinceText, startText } from '../../text/students';
import styles from './HistoryView.module.css';

/** The header, the full strip and every entry, newest first (DESIGN.md
 * History). Choosing a swatch moves to its review's entry. */
export function HistoryView({ history }: { history: History }) {
  const { student, reviews } = history;
  const nameRef = useFocusOnChange<HTMLHeadingElement>(student.id);
  const entriesRef = useRef<HTMLDivElement>(null);
  /** The review whose swatch was chosen in the strip. */
  const [chosen, setChosen] = useState<number | null>(null);
  const newestFirst = reviews.toReversed();

  function showEntry(index: number) {
    const review = reviews[index];
    if (!review) return;
    setChosen(review.reviewId);
    const entry = entriesRef.current?.querySelector<HTMLElement>(
      `[data-review="${String(review.reviewId)}"]`,
    );
    entry?.scrollIntoView({ block: 'start' });
    entry?.focus({ preventScroll: true });
  }

  return (
    <>
      <div className={styles.header}>
        <h1 ref={nameRef} tabIndex={-1} className={styles.name}>
          {student.name}
        </h1>
        <p className={styles.details}>{detailsText(student)}</p>
        {reviews.length > 0 && (
          <ColourStrip
            strip={reviews.map(({ heldOn, entry }) => ({
              heldOn,
              colour: entry?.colour ?? null,
            }))}
            label="Farver i gennemgangene"
            onSelect={showEntry}
          />
        )}
      </div>
      {reviews.length === 0 ? (
        <p className={styles.none}>Ingen gennemgange endnu</p>
      ) : (
        <div ref={entriesRef} className={styles.entries}>
          {newestFirst.map(({ reviewId, heldOn, entry }) => (
            <article
              key={reviewId}
              data-review={reviewId}
              data-chosen={reviewId === chosen || undefined}
              tabIndex={-1}
              className={styles.entry}
            >
              <ColourOnDate
                as="h2"
                colour={entry?.colour ?? null}
                heldOn={heldOn}
              />
              {entry ? (
                <EntryText entry={entry} headingLevel={3} />
              ) : (
                <p className={styles.none}>
                  Ingen vurdering i denne gennemgang
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}

/** For example "3. semester · Startede august 2025". A former student's
 * semester today would mean nothing, so they get the date they left. */
function detailsText(student: Student): string {
  if (!student.current && student.archivedOn !== null) {
    return `${startText(student)} · ${formerSinceText(student.archivedOn)}`;
  }
  const semester =
    student.semester === null ? STARTS_LATER : semesterTitle(student.semester);
  return `${semester} · ${startText(student)}`;
}
