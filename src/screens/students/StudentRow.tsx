import { Archive, ArchiveRestore, Pencil } from 'lucide-react';
import { useId } from 'react';

import type { Student } from '../../api';
import { Button } from '../../components/Button';
import styles from './StudentRow.module.css';
import { formerSinceText, startText } from './studentText';

export type MoveAction = 'archive' | 'restore';
export type RowAction = 'edit' | MoveAction;

interface StudentRowProps {
  student: Student;
  onEdit: (student: Student) => void;
  onMove: (student: Student, action: MoveAction) => void;
}

/** One student: name, start term and the row's actions. The buttons are
 * described by the name, so a screen reader says whose row they act on. */
export function StudentRow({ student, onEdit, onMove }: StudentRowProps) {
  const nameId = useId();
  const action: MoveAction =
    student.archivedOn === null ? 'archive' : 'restore';
  return (
    <li className={styles.row} data-student={student.id}>
      <span id={nameId} className={styles.name}>
        {student.name}
      </span>
      <span className={styles.details}>
        <span>{startText(student)}</span>
        {student.archivedOn !== null && (
          <span>{formerSinceText(student.archivedOn)}</span>
        )}
      </span>
      <span className={styles.actions}>
        <Button
          variant="quiet"
          icon={<Pencil aria-hidden="true" />}
          aria-describedby={nameId}
          data-action="edit"
          onClick={() => {
            onEdit(student);
          }}
        >
          Redigér
        </Button>
        <Button
          variant="quiet"
          icon={
            action === 'archive' ? (
              <Archive aria-hidden="true" />
            ) : (
              <ArchiveRestore aria-hidden="true" />
            )
          }
          aria-describedby={nameId}
          data-action={action}
          onClick={() => {
            onMove(student, action);
          }}
        >
          {action === 'archive' ? 'Flyt til tidligere elever' : 'Flyt tilbage'}
        </Button>
      </span>
    </li>
  );
}
