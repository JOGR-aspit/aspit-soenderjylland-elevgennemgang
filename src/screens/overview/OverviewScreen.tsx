import { useCallback, useRef } from 'react';

import { listStaff, overview, type Scale } from '../../api';
import { Button } from '../../components/Button';
import { SCALES } from '../../components/scales';
import { SegmentedControl } from '../../components/SegmentedControl';
import { EmptyState } from '../../components/EmptyState';
import { ReadProblem } from '../../components/ReadProblem';
import { useLoaded } from '../../components/useLoaded';
import { SCALE_NAMES } from '../../text/colours';
import { OverviewTable } from './OverviewTable';
import styles from './OverviewScreen.module.css';

const CANNOT_READ =
  'Elevgennemgang kan ikke læse overblikket fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

const SCALE_OPTIONS = SCALES.map((value) => ({
  value,
  label: SCALE_NAMES[value],
}));

interface OverviewScreenProps {
  flush: () => Promise<boolean>;
  /** The scale shown, which the shell keeps while the window is open. */
  scale: Scale;
  onScaleChange: (scale: Scale) => void;
  /** The student whose history was just closed; their row gets focus. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
  onShowStudents: () => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Overblik": every current student with their colours in the most recent
 * reviews and a mark on those who dropped (features/overview-and-history.md),
 * on Trivsel or Parathed (features/trivsel-and-parathed.md), with their
 * Fokus (features/overview-fokus-and-action-points.md). Switching the scale
 * reads nothing, because the overview carries both. It is read after
 * waiting changes are saved, so a colour just chosen in the review counts,
 * and with the staff list for the chips. */
export function OverviewScreen({
  flush,
  scale,
  onScaleChange,
  returnTo,
  onShowHistory,
  onShowStudents,
  onUseAnotherFile,
  filePath,
}: OverviewScreenProps) {
  const read = useCallback(
    () =>
      flush()
        .then(() => Promise.all([overview(), listStaff()]))
        .then(([read, staff]) => ({ overview: read, staff })),
    [flush],
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const loaded = useLoaded(read, headingRef);
  const showsTable =
    loaded.state === 'loaded' && loaded.data.overview.students.length > 0;

  return (
    <div className={styles.screen}>
      <div className={styles.titleRow}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          Overblik
        </h1>
        {showsTable && (
          <SegmentedControl
            label="Vis farver for"
            options={SCALE_OPTIONS}
            value={scale}
            onChange={onScaleChange}
          />
        )}
      </div>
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
        (loaded.data.overview.students.length === 0 ? (
          <EmptyState
            title={
              loaded.data.overview.anyFormer
                ? 'Ingen nuværende elever'
                : 'Ingen elever endnu'
            }
            hint={
              loaded.data.overview.anyFormer
                ? 'De tidligere elever og deres historik finder du under Elever.'
                : 'Tilføj eleverne under Elever.'
            }
          >
            <Button onClick={onShowStudents}>Gå til Elever</Button>
          </EmptyState>
        ) : (
          <OverviewTable
            overview={loaded.data.overview}
            staff={loaded.data.staff}
            scale={scale}
            returnTo={returnTo}
            onShowHistory={onShowHistory}
          />
        ))}
    </div>
  );
}
