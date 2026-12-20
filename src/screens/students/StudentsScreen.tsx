import { useEffect, useRef, useState } from 'react';

import {
  listStaff,
  listStudents,
  type StaffMember,
  type StudentList,
} from '../../api';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import type { Save } from '../../components/useSaver';
import { chosenStaff } from '../staff/chosenStaff';
import { FocusPicker } from '../staff/FocusPicker';
import { useFocusEdits } from '../staff/useFocusEdits';
import { StudentListView } from './StudentListView';
import styles from './StudentsScreen.module.css';

/** The students, and the staff whose chips show their Fokus. */
function readStudentsAndStaff() {
  return Promise.all([listStudents(), listStaff()]).then(([list, staff]) => ({
    list,
    staff,
  }));
}

const CANNOT_READ =
  'Elevgennemgang kan ikke læse elevlisten fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface StudentsScreenProps {
  save: Save;
  /** A student was just deleted from their history. */
  studentDeleted: boolean;
  /** The student whose history was just closed; their row gets focus. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Elever": keeping the list of students up to date (features/students.md). */
export function StudentsScreen({
  save,
  studentDeleted,
  returnTo,
  onShowHistory,
  onUseAnotherFile,
  filePath,
}: StudentsScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const students = useLoaded(readStudentsAndStaff, headingRef);
  /** The student whose Fokus is being chosen. */
  const [choosingFocus, setChoosingFocus] = useState<number | null>(null);
  /** What was ticked here, which the list's answers to other writes do
   * not undo. */
  const focus = useFocusEdits(save);
  // The button that opened the deletion is gone with the history.
  useEffect(() => {
    if (studentDeleted) headingRef.current?.focus();
  }, [studentDeleted]);
  return (
    <div className={styles.screen}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Elever
      </h1>
      {students.state === 'failed' && (
        <ReadProblem
          path={filePath}
          message={CANNOT_READ}
          failures={students.failures}
          onRetry={students.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      )}
      {students.state === 'loaded' && (
        <StudentListView
          list={students.data.list}
          focusOf={(student) =>
            chosenStaff(
              students.data.staff,
              focus.focusOf(student.id, student.focus),
            )
          }
          onChooseFocus={(student) => {
            setChoosingFocus(student.id);
          }}
          onListChange={(list) => {
            students.set({ ...students.data, list });
          }}
          save={save}
          message={studentDeleted ? 'Eleven er slettet.' : ''}
          headingRef={headingRef}
          returnTo={returnTo}
          onShowHistory={onShowHistory}
        />
      )}
      {students.state === 'loaded' && choosingFocus !== null && (
        <ChooseFocus
          {...students.data}
          studentId={choosingFocus}
          focusOf={focus.focusOf}
          onChange={focus.change}
          onClose={() => {
            setChoosingFocus(null);
          }}
        />
      )}
    </div>
  );
}

interface ChooseFocusProps {
  list: StudentList;
  staff: readonly StaffMember[];
  studentId: number;
  focusOf: (studentId: number, stored: readonly number[]) => readonly number[];
  onChange: (studentId: number, focus: number[]) => void;
  onClose: () => void;
}

/** The Fokus picker for one student on Elever. Each tick is saved at once
 * and shows straight away; a failed save shows in the save banner and is
 * sent again with the next change. */
function ChooseFocus({
  list,
  staff,
  studentId,
  focusOf,
  onChange,
  onClose,
}: ChooseFocusProps) {
  const student = [...list.current, ...list.former].find(
    ({ id }) => id === studentId,
  );
  if (!student) return null;
  return (
    <FocusPicker
      studentName={student.name}
      staff={staff}
      chosen={focusOf(student.id, student.focus)}
      onChange={(focus) => {
        onChange(student.id, focus);
      }}
      onClose={onClose}
    />
  );
}
