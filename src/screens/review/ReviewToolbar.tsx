import { CalendarDays } from 'lucide-react';
import { useId, type RefObject } from 'react';

import { Button } from '../../components/Button';
import { longDate } from '../../text/dates';
import { NO_STUDENTS_TO_REVIEW } from './reviewText';
import styles from './ReviewToolbar.module.css';

interface ReviewToolbarProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  heldOn: string;
  /** A review started today would have students. */
  canStart: boolean;
  onChangeDate: () => void;
  onStartNew: () => void;
}

/** The review's title row: its date, "Ret dato" and "Start ny gennemgang"
 * (DESIGN.md Layout, review screen). */
export function ReviewToolbar({
  headingRef,
  heldOn,
  canStart,
  onChangeDate,
  onStartNew,
}: ReviewToolbarProps) {
  const noStudentsId = useId();
  return (
    <div className={styles.toolbar}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Gennemgang {longDate(heldOn)}
      </h1>
      <Button
        variant="quiet"
        icon={<CalendarDays aria-hidden="true" />}
        onClick={onChangeDate}
      >
        Ret dato
      </Button>
      <div className={styles.startNew}>
        {!canStart && (
          <p id={noStudentsId} className={styles.noStudents}>
            {NO_STUDENTS_TO_REVIEW}
          </p>
        )}
        <Button
          disabled={!canStart}
          aria-describedby={canStart ? undefined : noStudentsId}
          onClick={onStartNew}
        >
          Start ny gennemgang
        </Button>
      </div>
    </div>
  );
}
