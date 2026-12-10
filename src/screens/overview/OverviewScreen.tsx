import { useCallback, useRef } from 'react';

import { overview } from '../../api';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import { OverviewTable } from './OverviewTable';
import styles from './OverviewScreen.module.css';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse overblikket fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface OverviewScreenProps {
  flush: () => Promise<boolean>;
  /** The student whose history was just closed; their row gets focus. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
  onShowStudents: () => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Overblik": every current student with their colours in the most recent
 * reviews and a mark on those who dropped (features/overview-and-history.md).
 * It is read after waiting changes are saved, so a colour just chosen in
 * the review counts. */
export function OverviewScreen({
  flush,
  returnTo,
  onShowHistory,
  onShowStudents,
  onUseAnotherFile,
  filePath,
}: OverviewScreenProps) {
  const read = useCallback(() => flush().then(overview), [flush]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const loaded = useLoaded(read, headingRef);

  return (
    <div className={styles.screen}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Overblik
      </h1>
      {loaded.state === 'failed' && (
        <ReadProblem
          path={filePath}
          message={CANNOT_READ}
          failures={loaded.failures}
          onRetry={loaded.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      )}
      {loaded.state === 'loaded' &&
        (loaded.data.students.length === 0 ? (
          <EmptyState
            title={
              loaded.data.anyFormer
                ? 'Ingen nuværende elever'
                : 'Ingen elever endnu'
            }
            hint={
              loaded.data.anyFormer
                ? 'De tidligere elever og deres historik finder du under Elever.'
                : 'Tilføj eleverne under Elever.'
            }
          >
            <Button onClick={onShowStudents}>Gå til Elever</Button>
          </EmptyState>
        ) : (
          <OverviewTable
            overview={loaded.data}
            returnTo={returnTo}
            onShowHistory={onShowHistory}
          />
        ))}
    </div>
  );
}
