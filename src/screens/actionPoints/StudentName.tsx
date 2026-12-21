import type { StudentActionPoints } from '../../api';
import styles from './ActionPointGroups.module.css';

interface StudentNameProps {
  student: StudentActionPoints;
  id?: string;
  onOpen: (studentId: number) => void;
}

/** The student's name, which opens them on the review screen. A student
 * whose start term was moved to after today is not on that screen, so
 * their name is plain text. */
export function StudentName({ student, id, onOpen }: StudentNameProps) {
  if (student.semester === null) {
    return (
      <span id={id} className={styles.plainName}>
        {student.name}
      </span>
    );
  }
  return (
    <button
      id={id}
      type="button"
      className={styles.name}
      onClick={() => {
        onOpen(student.id);
      }}
    >
      {student.name}
    </button>
  );
}
