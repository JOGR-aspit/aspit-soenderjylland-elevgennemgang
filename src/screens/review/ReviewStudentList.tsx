import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { Review, ReviewStudent } from '../../api';
import { SCALES } from '../../components/scales';
import { StatusSwatch } from '../../components/StatusSwatch';
import type { SemesterGroup } from '../semesterGroups';
import styles from './ReviewStudentList.module.css';
import { swatchLabel } from '../../text/colours';
import { LACKS_WELLBEING, progressText } from './reviewText';

interface ReviewStudentListProps {
  review: Review;
  groups: readonly SemesterGroup<ReviewStudent>[];
  currentId: number | undefined;
  onSelect: (studentId: number) => void;
}

/** The students in the review, grouped by semester on the review date, with
 * the colours recorded so far, Trivsel then Parathed (DESIGN.md Student
 * List, review screen). The order never changes during a review. */
export function ReviewStudentList({
  review,
  groups,
  currentId,
  onSelect,
}: ReviewStudentListProps) {
  const currentRef = useRef<HTMLButtonElement>(null);

  // The list is longer than the window; keep the current student in view.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [currentId]);

  return (
    <nav aria-label="Elever i gennemgangen" className={styles.list}>
      <p className={styles.progress}>
        {review.progress.complete && (
          <Check aria-hidden="true" className={styles.doneIcon} />
        )}
        {progressText(review.progress)}
      </p>
      {groups.map((group) => (
        <section
          key={group.title}
          aria-label={group.title}
          className={styles.group}
        >
          <h2 className={styles.groupTitle}>{group.title}</h2>
          <ul className={styles.rows}>
            {group.students.map((student) => {
              const current = student.id === currentId;
              return (
                <li key={student.id}>
                  <button
                    ref={current ? currentRef : undefined}
                    type="button"
                    aria-current={current ? 'true' : undefined}
                    className={styles.row}
                    onClick={() => {
                      onSelect(student.id);
                    }}
                  >
                    <span className={styles.text}>
                      <span className={styles.name}>{student.name}</span>
                      {student.lacksWellbeing && (
                        <span className={styles.lacksWellbeing}>
                          {LACKS_WELLBEING}
                        </span>
                      )}
                    </span>
                    <span className={styles.swatches}>
                      {SCALES.map((scale) => (
                        <StatusSwatch
                          key={scale}
                          colour={student.colours[scale]}
                          label={swatchLabel(
                            scale,
                            student.colours[scale],
                            review.heldOn,
                          )}
                        />
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}
