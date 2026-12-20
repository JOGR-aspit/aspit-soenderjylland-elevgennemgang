import { Archive, ArchiveRestore, History, Pencil } from 'lucide-react';
import { useId } from 'react';

import type { StaffMember, Student } from '../../api';
import { Button } from '../../components/Button';
import { StaffButton } from '../../components/StaffButton';
import { focusText } from '../../text/staff';
import { chosenStaff } from '../staff/chosenStaff';
import styles from './StudentRow.module.css';
import { formerSinceText, startText } from '../../text/students';

export type MoveAction = 'archive' | 'restore';
export type RowAction = 'history' | 'edit' | MoveAction;

interface StudentRowProps {
  student: Student;
  /** Every staff member, for the chips of the student's Fokus. */
  staff: readonly StaffMember[];
  onChooseFocus: (student: Student) => void;
  onEdit: (student: Student) => void;
  onMove: (student: Student, action: MoveAction) => void;
  onShowHistory: (studentId: number) => void;
}

/** One student: name, start term, their Fokus and the row's actions: their
 * history, changing them and moving them. The buttons are described by
 * the name, so a screen reader says whose row they act on. */
export function StudentRow({
  student,
  staff,
  onChooseFocus,
  onEdit,
  onMove,
  onShowHistory,
}: StudentRowProps) {
  const nameId = useId();
  const focus = chosenStaff(staff, student.focus);
  const action: MoveAction = student.current ? 'archive' : 'restore';
  return (
    <li className={styles.row} data-student={student.id}>
      <span id={nameId} className={styles.name}>
        {student.name}
      </span>
      <span className={styles.details}>
        <span>{startText(student)}</span>
        {!student.current && <span>{formerSinceText(student.archivedOn)}</span>}
      </span>
      <span className={styles.focus}>
        <StaffButton
          chosen={focus}
          label={focusText(focus)}
          maxChips={3}
          prefix="Fokus"
          emptyText="Ingen fokus"
          data-action="focus"
          onClick={() => {
            onChooseFocus(student);
          }}
        />
      </span>
      <span className={styles.actions}>
        <Button
          variant="quiet"
          icon={<History aria-hidden="true" />}
          aria-describedby={nameId}
          data-action="history"
          onClick={() => {
            onShowHistory(student.id);
          }}
        >
          Se historik
        </Button>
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
