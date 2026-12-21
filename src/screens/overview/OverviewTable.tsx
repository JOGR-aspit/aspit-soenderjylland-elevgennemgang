import { useEffect, useRef } from 'react';

import type {
  ActionPoint,
  Overview,
  OverviewStudent,
  Period,
  Scale,
  StaffMember,
} from '../../api';
import { ColourGraph } from '../../components/ColourGraph';
import { ColourGraphAxis } from '../../components/ColourGraphAxis';
import { DropMarker } from '../../components/DropMarker';
import { StaffChipList } from '../../components/StaffChipList';
import { SCALE_NAMES } from '../../text/colours';
import { shortDate } from '../../text/dates';
import { FOCUS } from '../../text/staff';
import { STARTS_LATER } from '../../text/students';
import { groupBySemester } from '../semesterGroups';
import { chosenStaff } from '../staff/chosenStaff';
import styles from './OverviewTable.module.css';

interface OverviewTableProps {
  overview: Overview;
  /** Every staff member, for the chips of each student's Fokus and
   * responsible staff. */
  staff: readonly StaffMember[];
  /** The overview carries both scales and shows this one. */
  scale: Scale;
  /** The student whose history was just closed; their row gets focus. */
  returnTo: number | null;
  onShowHistory: (studentId: number) => void;
}

/** The students under their semester, each with the staff with Fokus on
 * them, a graph of their colours in the last 12 months under the period's
 * axis, the date of their latest vurdering, the drop marker and the action
 * points of their latest, on one scale (DESIGN.md Overview). The whole row
 * opens the student's history. */
export function OverviewTable({
  overview,
  staff,
  scale,
  returnTo,
  onShowHistory,
}: OverviewTableProps) {
  const tableRef = useRef<HTMLTableElement>(null);
  const groups = groupBySemester(overview.students, STARTS_LATER);
  // The name, Fokus, the graph, the latest date, the drop marker and the
  // action points.
  const columns = 6;
  const name = SCALE_NAMES[scale].toLowerCase();
  const noVurderinger = overview.students.every(
    ({ latestOn }) => latestOn === null,
  );
  const noColours =
    !noVurderinger &&
    overview.students.every(({ swatches }) =>
      swatches.every(({ colours }) => colours[scale] === null),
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
      {noVurderinger && (
        <p className={styles.noReviews}>Ingen vurderinger endnu.</p>
      )}
      {noColours && (
        <p className={styles.noReviews}>
          Ingen elever har fået en farve for {name} i de seneste 12 måneder.
        </p>
      )}
      <div className={styles.panel}>
        <table
          ref={tableRef}
          aria-label={`Overblik over ${name}`}
          className={styles.table}
        >
          {/* Fixed widths, so the columns line up in every group; the
              action points take the rest. */}
          <colgroup>
            <col className={styles.nameColumn} />
            <col className={styles.focusColumn} />
            <col className={styles.graphColumn} />
            <col className={styles.latestColumn} />
            <col className={styles.dropColumn} />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={styles.nameHeader}>
                Elev
              </th>
              <th scope="col" className={styles.focusHeader}>
                {FOCUS}
              </th>
              <td className={styles.axisHeader}>
                <ColourGraphAxis
                  period={overview.period}
                  endsToday
                  size="small"
                />
              </td>
              <th scope="col" className={styles.latestHeader}>
                Seneste vurdering
              </th>
              <td />
              <th scope="col" className={styles.actionPointsHeader}>
                Handlinger
              </th>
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
                  period={overview.period}
                  staff={staff}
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
  period: Period;
  staff: readonly StaffMember[];
  scale: Scale;
  onShowHistory: (studentId: number) => void;
}

function StudentRow({
  student,
  period,
  staff,
  scale,
  onShowHistory,
}: StudentRowProps) {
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
      <td className={styles.focusCell}>
        <StaffChipList
          staff={chosenStaff(staff, student.focus)}
          label={FOCUS}
          compact
        />
      </td>
      <td className={styles.graphCell}>
        <ColourGraph
          period={period}
          scale={scale}
          swatches={student.swatches}
          span="lastYear"
          size="small"
        />
      </td>
      <td className={styles.latestCell}>
        {student.latestOn && shortDate(student.latestOn)}
      </td>
      <td className={styles.dropCell}>
        {dropped && <DropMarker scale={scale} dropped={dropped} />}
      </td>
      <td className={styles.actionPointsCell}>
        <ActionPoints points={student.actionPoints} staff={staff} />
      </td>
    </tr>
  );
}

interface ActionPointsProps {
  points: readonly ActionPoint[];
  staff: readonly StaffMember[];
}

/** The action points of the student's latest vurdering, in the order typed,
 * each on a line of its own with its responsible staff after it, as on
 * Handlinger. Draws nothing without action points. */
function ActionPoints({ points, staff }: ActionPointsProps) {
  if (points.length === 0) return null;
  return (
    <ul aria-label="Handlinger" className={styles.actionPoints}>
      {points.map((point, index) => (
        <li key={index}>
          {point.text}
          <StaffChipList
            staff={chosenStaff(staff, point.staff)}
            label="Ansvarlige"
            compact
            className={styles.responsible}
          />
        </li>
      ))}
    </ul>
  );
}
