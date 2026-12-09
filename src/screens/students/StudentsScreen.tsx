import { useRef } from 'react';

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
  /** The student whose history was just closed; their row gets focus. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
  onUseAnotherFile: () => void;
}

/** "Elever": keeping the list of students up to date (features/students.md). */
export function StudentsScreen({
  save,
  returnTo,
  onShowHistory,
  onUseAnotherFile,
}: StudentsScreenProps) {
  const students = useLoaded(listStudents);
  const headingRef = useRef<HTMLHeadingElement>(null);
  return (
    <div className={styles.screen}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Elever
      </h1>
      {students.state === 'failed' && (
        <ReadProblem
          message={CANNOT_READ}
          onRetry={students.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      )}
      {students.state === 'loaded' && (
        <StudentListView
          list={students.data}
          onListChange={students.set}
          save={save}
          headingRef={headingRef}
          returnTo={returnTo}
          onShowHistory={onShowHistory}
        />
      )}
    </div>
  );
}
