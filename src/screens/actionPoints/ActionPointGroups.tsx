import { useId } from 'react';

import type {
  ActionPointList,
  StaffMember,
  StudentActionPoints,
} from '../../api';
import { SCALES } from '../../components/scales';
import { StaffChipList } from '../../components/StaffChipList';
import { StatusSwatch } from '../../components/StatusSwatch';
import { swatchLabel } from '../../text/colours';
import { inSemesterOrder } from '../semesterGroups';
import { chosenStaff } from '../staff/chosenStaff';
import styles from './ActionPointGroups.module.css';

interface ActionPointGroupsProps {
  list: ActionPointList;
  /** Every staff member, for the chips of the responsible staff. */
  staff: readonly StaffMember[];
  onOpenStudent: (studentId: number) => void;
}

/** One group per student, in the review's order but without its semester
 * headings, because the list is read aloud as one sequence (DESIGN.md
 * Action Point List). */
export function ActionPointGroups({
  list,
  staff,
  onOpenStudent,
}: ActionPointGroupsProps) {
  return (
    <ul className={styles.groups}>
      {inSemesterOrder(list.students).map((student) => (
        <StudentGroup
          key={student.id}
          student={student}
          staff={staff}
          heldOn={list.heldOn}
          onOpen={() => {
            onOpenStudent(student.id);
          }}
        />
      ))}
    </ul>
  );
}

interface StudentGroupProps {
  student: StudentActionPoints;
  staff: readonly StaffMember[];
  heldOn: string;
  onOpen: () => void;
}

/** The student's colours, Trivsel then Parathed, and name, which opens them
 * on the review screen, then their action points in the order they were
 * typed, each with its responsible staff. */
function StudentGroup({ student, staff, heldOn, onOpen }: StudentGroupProps) {
  const nameId = useId();
  return (
    <li className={styles.group}>
      <h2 className={styles.heading}>
        <span className={styles.swatches}>
          {SCALES.map((scale) => (
            <StatusSwatch
              key={scale}
              colour={student.colours[scale]}
              label={swatchLabel(scale, student.colours[scale], heldOn)}
            />
          ))}
        </span>
        <button
          id={nameId}
          type="button"
          className={styles.name}
          onClick={onOpen}
        >
          {student.name}
        </button>
      </h2>
      <ul aria-labelledby={nameId} className={styles.points}>
        {student.actionPoints.map((point, index) => (
          <li key={index}>
            {point.text}
            <StaffChipList
              staff={chosenStaff(staff, point.staff)}
              label="Ansvarlige"
              className={styles.chips}
            />
          </li>
        ))}
      </ul>
    </li>
  );
}
