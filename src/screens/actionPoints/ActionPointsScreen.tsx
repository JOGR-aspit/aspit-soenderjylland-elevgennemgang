import { useCallback, useRef } from 'react';

import { actionPointList, listStaff } from '../../api';
import { EmptyState } from '../../components/EmptyState';
import { ReadProblem } from '../../components/ReadProblem';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useLoaded } from '../../components/useLoaded';
import { ActionPointGroups } from './ActionPointGroups';
import { ActionPointsByStaff } from './ActionPointsByStaff';
import styles from './ActionPointsScreen.module.css';
import { countText, TITLE, titleText } from './actionPointText';

/** How Handlinger lists the action points: by student or by staff
 * member. */
export type ActionPointsBy = 'student' | 'staff';

const BY_OPTIONS: readonly { value: ActionPointsBy; label: string }[] = [
  { value: 'student', label: 'Elev' },
  { value: 'staff', label: 'Medarbejder' },
];

const CANNOT_READ =
  'Elevgennemgang kan ikke læse handlingerne fra filen. Filen er ikke ændret. Prøv igen, eller brug en anden fil.';

interface ActionPointsScreenProps {
  flush: () => Promise<boolean>;
  /** How the list is read, which the shell keeps while the window is
   * open. */
  by: ActionPointsBy;
  onByChange: (by: ActionPointsBy) => void;
  /** Opens the review screen at a student, to correct their action
   * points. */
  onOpenStudent: (reviewId: number, studentId: number) => void;
  onUseAnotherFile: () => void;
  /** The open file, which a problem reading it names. */
  filePath: string;
}

/** "Handlinger": every action point from the latest review, grouped by
 * student or by staff member, to read aloud at the end of a meeting
 * (features/action-points.md, features/staff.md). It is read after waiting
 * changes are saved, so an action point just typed or corrected is in it,
 * and with the staff list for the responsible staff. */
export function ActionPointsScreen({
  flush,
  by,
  onByChange,
  onOpenStudent,
  onUseAnotherFile,
  filePath,
}: ActionPointsScreenProps) {
  const read = useCallback(
    () =>
      flush()
        .then(() => Promise.all([actionPointList(), listStaff()]))
        .then(([list, staff]) => ({ list, staff })),
    [flush],
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const loaded = useLoaded(read, headingRef);

  // The title names the review, so it waits for the read.
  if (loaded.state === 'loading') return null;
  if (loaded.state === 'failed') {
    return (
      <div className={styles.screen}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          {TITLE}
        </h1>
        <ReadProblem
          path={filePath}
          message={CANNOT_READ}
          failures={loaded.failures}
          onRetry={loaded.reload}
          onUseAnotherFile={onUseAnotherFile}
        />
      </div>
    );
  }

  const { list, staff } = loaded.data;
  if (list === null) {
    return (
      <div className={styles.screen}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          {TITLE}
        </h1>
        <EmptyState
          title="Ingen gennemgange endnu"
          hint="Når I har holdt en gennemgang, står dens handlinger her."
        />
      </div>
    );
  }
  return (
    <div className={styles.screen}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
            {titleText(list.heldOn)}
          </h1>
          {list.students.length > 0 && (
            <SegmentedControl
              label="Vis efter"
              options={BY_OPTIONS}
              value={by}
              onChange={onByChange}
            />
          )}
        </div>
        {list.students.length > 0 && (
          <p className={styles.count}>{countText(list.students)}</p>
        )}
      </div>
      {list.students.length > 0 ? (
        <ListBy
          by={by}
          list={list}
          staff={staff}
          onOpenStudent={(studentId) => {
            onOpenStudent(list.reviewId, studentId);
          }}
        />
      ) : (
        <EmptyState
          title="Ingen handlinger i denne gennemgang"
          hint="Handlingerne skrives for hver elev under Gennemgang."
        />
      )}
    </div>
  );
}

/** The action points by student or by staff member. */
function ListBy({
  by,
  ...props
}: Parameters<typeof ActionPointGroups>[0] & { by: ActionPointsBy }) {
  return by === 'student' ? (
    <ActionPointGroups {...props} />
  ) : (
    <ActionPointsByStaff {...props} />
  );
}
