import { useRef } from 'react';

import { listStudents } from '../../api';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { useLoaded } from '../../components/useLoaded';
import type { Save } from '../../components/useSaver';
import { StudentListView } from './StudentListView';
import styles from './StudentsScreen.module.css';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse elevlisten fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface StudentsScreenProps {
  save: Save;
  onUseAnotherFile: () => void;
}

/** "Elever": keeping the list of students up to date (features/students.md). */
export function StudentsScreen({
  save,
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
        <div className={styles.problem}>
          <Notice tone="problem">
            <p>{CANNOT_READ}</p>
          </Notice>
          <div className={styles.problemActions}>
            <Button variant="primary" onClick={students.reload}>
              Prøv igen
            </Button>
            <Button onClick={onUseAnotherFile}>Brug en anden fil</Button>
          </div>
        </div>
      )}
      {students.state === 'loaded' && (
        <StudentListView
          list={students.data}
          onListChange={students.set}
          save={save}
          headingRef={headingRef}
        />
      )}
    </div>
  );
}
