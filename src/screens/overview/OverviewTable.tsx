import { useEffect, useRef } from 'react';

import type { Overview, OverviewStudent, Scale } from '../../api';
import { DropMarker } from '../../components/DropMarker';
import { StatusSwatch } from '../../components/StatusSwatch';
import { SCALE_NAMES, swatchLabel } from '../../text/colours';
import { shortDate } from '../../text/dates';
import { STARTS_LATER } from '../../text/students';
import { groupBySemester } from '../semesterGroups';
import styles from './OverviewTable.module.css';

interface OverviewTableProps {
  overview: Overview;
  /** The overview carries both scales and shows this one. */
  scale: Scale;
  /** The student whose history was just closed; their row gets focus. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
}

/** The students under their semester, one dated column per recent review,
 * oldest left, with the colours and drops of one scale (DESIGN.md
 * Overview). The whole row opens the student's history. */
export function OverviewTable({
  overview,
  scale,
  returnTo,
  onShowHistory,
}: OverviewTableProps) {
  const tableRef = useRef<HTMLTableElement>(null);
  const groups = groupBySemester(overview.students, STARTS_LATER);
  // One column for the name, one per review, one for the drop marker.
  const columns = overview.dates.length + 2;
  const name = SCALE_NAMES[scale].toLowerCase();
  const noColours =
    overview.dates.length > 0 &&
    overview.students.every(({ strip }) =>
      strip.every((place) => place?.colours[scale] == null),
    );

  // Back from a history: on the row the user left from.
  useEffect(() => {
    if (returnTo === null) return;
    tableRef.current
      ?.querySelector<HTMLElement>(
        `[data-student="${String(returnTo)}"] button`,
      )
      ?.focus();
  }, [returnTo]);

  return (
    <div className={styles.view}>
      {overview.dates.length === 0 && (
        <p className={styles.noReviews}>Der er ingen gennemgange endnu.</p>
      )}
      {noColours && (
        <p className={styles.noReviews}>
          Ingen elever har fået en farve for {name} i disse gennemgange.
        </p>
      )}
      <div className={styles.panel}>
        <table
          ref={tableRef}
          aria-label={`Overblik over ${name}`}
          className={styles.table}
        >
          <thead>
            <tr>
              <th scope="col" className={styles.nameHeader}>
                Elev
              </th>
              {overview.dates.map((date, index) => (
                <th key={index} scope="col" className={styles.dateHeader}>
                  {shortDate(date)}
                </th>
              ))}
              <td />
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.title}>
              <tr>
                <th scope="rowgroup" colSpan={columns} className={styles.group}>
                  <h2 className={styles.groupTitle}>{group.title}</h2>
                </th>
              </tr>
              {group.students.map((student) => (
                <StudentRow
                  key={student.id}
                  student={student}
                  scale={scale}
                  onShowHistory={onShowHistory}
                />
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

interface StudentRowProps {
  student: OverviewStudent;
  scale: Scale;
  onShowHistory: (studentId: number) => void;
}

function StudentRow({ student, scale, onShowHistory }: StudentRowProps) {
  const dropped = student.dropped[scale];
  return (
    // A click anywhere on the row opens the history, as the name's button
    // does from the keyboard: its click reaches the row.
    <tr
      data-student={student.id}
      className={styles.row}
      onClick={() => {
        onShowHistory(student.id);
      }}
    >
      <th scope="row" className={styles.nameCell}>
        <button type="button" className={styles.name}>
          {student.name}
        </button>
      </th>
      {student.strip.map((swatch, index) => (
        <td key={index} className={styles.swatchCell}>
          {swatch && (
            <StatusSwatch
              colour={swatch.colours[scale]}
              label={swatchLabel(scale, swatch.colours[scale], swatch.heldOn)}
            />
          )}
        </td>
      ))}
      <td className={styles.dropCell}>
        {dropped && <DropMarker scale={scale} dropped={dropped} />}
      </td>
    </tr>
  );
}
