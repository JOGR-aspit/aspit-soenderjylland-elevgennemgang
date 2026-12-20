import { useId, useRef, useState } from 'react';

import type { History, StaffMember, Student } from '../../api';
import { ColourStrip } from '../../components/ColourStrip';
import { EntryDate, EntryText } from '../../components/PastEntry';
import { StaffChipList } from '../../components/StaffChipList';
import { coloursOf, SCALES } from '../../components/scales';
import { useFocusOnChange } from '../../components/useFocusOnChange';
import { semesterTitle } from '../../text/semesters';
import { FOCUS } from '../../text/staff';
import {
  STARTS_LATER,
  startedAndLeftText,
  startText,
} from '../../text/students';
import { chosenStaff } from '../staff/chosenStaff';
import styles from './HistoryView.module.css';

interface HistoryViewProps {
  history: History;
  /** Every staff member, for the chips of the student's Fokus. */
  staff: readonly StaffMember[];
}

/** The header with the student's Fokus, the full strip of each scale and
 * every entry, newest first (DESIGN.md History). Choosing a swatch in
 * either strip moves to its review's entry. */
export function HistoryView({ history, staff }: HistoryViewProps) {
  const { student, reviews } = history;
  const focus = chosenStaff(staff, student.focus);
  const nameRef = useFocusOnChange<HTMLHeadingElement>(student.id);
  const entriesRef = useRef<HTMLDivElement>(null);
  /** The review whose swatch was chosen in the strip. */
  const [chosen, setChosen] = useState<number | null>(null);
  const newestFirst = reviews.toReversed();
  const strip = reviews.map(({ heldOn, entry }) => ({
    heldOn,
    colours: coloursOf(entry),
  }));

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
        <div className={styles.detailsLine}>
          <p className={styles.details}>{detailsText(student)}</p>
          {focus.length > 0 && <FocusChips focus={focus} />}
        </div>
        {reviews.length > 0 &&
          SCALES.map((scale) => (
            <ColourStrip
              key={scale}
              scale={scale}
              strip={strip}
              reviews="gennemgangene"
              onSelect={showEntry}
            />
          ))}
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
              <EntryDate as="h2" heldOn={heldOn} />
              {entry ? (
                <EntryText
                  entry={entry}
                  heldOn={heldOn}
                  headingLevel={3}
                  responsible={(point) => chosenStaff(staff, point.staff)}
                />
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

/** The staff with Fokus on the student: what holds now, not at any
 * review. */
function FocusChips({ focus }: { focus: readonly StaffMember[] }) {
  const labelId = useId();
  return (
    <div className={styles.focus}>
      <span id={labelId} className={styles.focusLabel}>
        {FOCUS}
      </span>
      <StaffChipList staff={focus} labelledBy={labelId} />
    </div>
  );
}

/** For example "3. semester · Startede august 2025". A former student's
 * semester today would mean nothing, so they get the date they left. */
function detailsText(student: Student): string {
  if (!student.current) return startedAndLeftText(student);
  const semester =
    student.semester === null ? STARTS_LATER : semesterTitle(student.semester);
  return `${semester} · ${startText(student)}`;
}
