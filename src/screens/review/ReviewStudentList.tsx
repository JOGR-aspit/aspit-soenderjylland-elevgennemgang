import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { ReviewList, ReviewStudent } from '../../api';
import { SCALES } from '../../components/scales';
import { StatusSwatch } from '../../components/StatusSwatch';
import type { SemesterGroup } from '../semesterGroups';
import styles from './ReviewStudentList.module.css';
import { swatchLabel } from '../../text/colours';
import { LACKS_WELLBEING, progressText } from './reviewText';

interface ReviewStudentListProps {
  list: ReviewList;
  /** The date the screen was read on, which the swatches' colours are
   * from. */
  today: string;
  groups: readonly SemesterGroup<ReviewStudent>[];
  currentId: number | undefined;
  onSelect: (studentId: number) => void;
}

/** Every current student who has started, grouped by semester today, with
 * the colours of their vurdering from today, Trivsel then Parathed
 * (DESIGN.md Student List, review screen). The order never changes while
 * the screen is open. */
export function ReviewStudentList({
  list,
  today,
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
        {list.progress.complete && (
          <Check aria-hidden="true" className={styles.doneIcon} />
        )}
        {progressText(list.progress)}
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
                            today,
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
