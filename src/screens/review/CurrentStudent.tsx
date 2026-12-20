import { useId } from 'react';

import type {
  EntryLimits,
  PreviousEntry,
  ReviewStudent,
  StaffMember,
  Strip,
} from '../../api';
import { StaffButton } from '../../components/StaffButton';
import { focusText } from '../../text/staff';
import { chosenStaff } from '../staff/chosenStaff';
import {
  NOT_STARTED_ON_REVIEW_DATE,
  semesterTitle,
} from '../../text/semesters';
import { coloursOf } from '../../components/scales';
import styles from './CurrentStudent.module.css';
import type { Draft } from './drafts';
import { EntryEditor, type CursorStart } from './EntryEditor';
import { PreviousEntryPanel } from './PreviousEntryPanel';
import { StudentStrip } from './StudentStrip';

interface CurrentStudentProps {
  student: ReviewStudent;
  /** The review's date. */
  heldOn: string;
  draft: Draft;
  /** What the core sent from the reviews before this one. */
  earlier: { previous: PreviousEntry | null; strip: Strip } | undefined;
  limits: EntryLimits;
  cursorIn: CursorStart;
  /** Every staff member, for chips and pickers. */
  staff: readonly StaffMember[];
  /** The staff with Fokus on the student, by ID. */
  focus: readonly number[];
  onChooseFocus: () => void;
  onChange: (draft: Draft, now: boolean) => void;
  onShowHistory: () => void;
}

/** The student being reviewed: name, semester and their Fokus, a colour
 * history strip for each scale, then the previous entry beside the new one
 * (DESIGN.md Layout, review screen). */
export function CurrentStudent({
  student,
  heldOn,
  draft,
  earlier,
  limits,
  cursorIn,
  staff,
  focus,
  onChooseFocus,
  onChange,
  onShowHistory,
}: CurrentStudentProps) {
  const nameId = useId();
  const focusStaff = chosenStaff(staff, focus);
  return (
    <section className={styles.student} aria-labelledby={nameId}>
      <div className={styles.heading}>
        <h2 id={nameId} className={styles.name}>
          {student.name}
        </h2>
        <p className={styles.semester}>
          {student.semester === null
            ? NOT_STARTED_ON_REVIEW_DATE
            : semesterTitle(student.semester)}
        </p>
        <span className={styles.focus}>
          <StaffButton
            chosen={focusStaff}
            label={focusText(focusStaff)}
            maxChips={3}
            prefix="Fokus"
            emptyText="Ingen fokus"
            onClick={onChooseFocus}
          />
          <span aria-hidden="true" className={styles.shortcut}>
            Alt+F
          </span>
        </span>
      </div>
      <StudentStrip
        // This review's swatches follow the colours as they are chosen.
        strip={[
          ...(earlier?.strip ?? []),
          { heldOn, colours: coloursOf(draft) },
        ]}
        onShowHistory={onShowHistory}
      />
      <div className={styles.columns}>
        <PreviousEntryPanel
          previous={earlier?.previous ?? null}
          staff={staff}
        />
        <section aria-label="Ny vurdering" className={styles.newEntry}>
          <h3 className={styles.columnTitle}>Ny vurdering</h3>
          {/* Its own inputs for each student, so nothing typed for one
              student, such as the undo history, can reach another. */}
          <EntryEditor
            key={student.id}
            draft={draft}
            limits={limits}
            staff={staff}
            focus={focus}
            cursorIn={cursorIn}
            onChange={onChange}
          />
        </section>
      </div>
    </section>
  );
}
