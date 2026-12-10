import { useEffect, useRef } from 'react';

import { listStudents } from '../../api';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import type { Save } from '../../components/useSaver';
import { StudentListView } from './StudentListView';
import styles from './StudentsScreen.module.css';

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
  const students = useLoaded(listStudents, headingRef);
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
          list={students.data}
          onListChange={students.set}
          save={save}
          message={studentDeleted ? 'Eleven er slettet.' : ''}
          headingRef={headingRef}
          returnTo={returnTo}
          onShowHistory={onShowHistory}
        />
      )}
    </div>
  );
}
