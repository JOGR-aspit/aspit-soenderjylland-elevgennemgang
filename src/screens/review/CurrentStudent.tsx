import { useId } from 'react';

import type { EntryLimits, PreviousEntry, ReviewStudent } from '../../api';
import { semesterTitle } from '../../text/semesters';
import styles from './CurrentStudent.module.css';
import type { Draft } from './drafts';
import { EntryEditor } from './EntryEditor';
import { PreviousEntryPanel } from './PreviousEntryPanel';
import { NOT_STARTED_ON_REVIEW_DATE } from './reviewText';

interface CurrentStudentProps {
  student: ReviewStudent;
  draft: Draft;
  previous: PreviousEntry | null;
  limits: EntryLimits;
  onChange: (draft: Draft, now: boolean) => void;
}

/** The student being reviewed: name and semester, then the previous entry
 * beside the new one (DESIGN.md Layout, review
 * screen). */
export function CurrentStudent({
  student,
  draft,
  previous,
  limits,
  onChange,
}: CurrentStudentProps) {
  const nameId = useId();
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
      </div>
      <div className={styles.columns}>
        <PreviousEntryPanel previous={previous} />
        <section aria-label="Ny vurdering" className={styles.newEntry}>
          <h3 className={styles.columnTitle}>Ny vurdering</h3>
          {/* Its own inputs for each student, so nothing typed for one
              student, such as the undo history, can reach another. */}
          <EntryEditor
            key={student.id}
            studentId={student.id}
            draft={draft}
            limits={limits}
            onChange={onChange}
          />
        </section>
      </div>
    </section>
  );
}
