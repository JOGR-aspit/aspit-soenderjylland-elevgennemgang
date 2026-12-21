import { useId, type ReactNode } from 'react';

import type { ActionPointList, StaffMember } from '../../api';
import { Avatar } from '../../components/Avatar';
import { StaffChipList } from '../../components/StaffChipList';
import groupStyles from './ActionPointGroups.module.css';
import styles from './ActionPointsByStaff.module.css';
import { pointCountText } from './actionPointText';
import { actionPointsByStaff, type StudentPoint } from './byStaff';

interface ActionPointsByStaffProps {
  list: ActionPointList;
  staff: readonly StaffMember[];
  onOpenStudent: (studentId: number) => void;
}

/** The latest vurderinger's action points per staff member, sorted by name,
 * then those without anyone under "Uden ansvarlig", so each person hears
 * what they agreed to (features/staff.md). */
export function ActionPointsByStaff({
  list,
  staff,
  onOpenStudent,
}: ActionPointsByStaffProps) {
  const { groups, withoutStaff } = actionPointsByStaff(list, staff);
  return (
    <ul className={groupStyles.groups}>
      {groups.map(({ member, points }) => (
        <Group
          key={member.id}
          heading={
            <>
              <Avatar photo={member.photo} size="small" />
              <span className={styles.who}>{member.name}</span>
            </>
          }
          points={points.map(({ student, point, others }) => ({
            student,
            point,
            after: others.length > 0 && (
              <span className={styles.others}>
                sammen med <StaffChipList staff={others} label="Sammen med" />
              </span>
            ),
          }))}
          onOpenStudent={onOpenStudent}
        />
      ))}
      {withoutStaff.length > 0 && (
        <Group
          heading={<span className={styles.who}>Uden ansvarlig</span>}
          points={withoutStaff}
          onOpenStudent={onOpenStudent}
        />
      )}
    </ul>
  );
}

interface GroupProps {
  heading: ReactNode;
  points: (StudentPoint & { after?: ReactNode })[];
  onOpenStudent: (studentId: number) => void;
}

/** A group's heading with its count, then each action point after the
 * student's name, which opens the student on the review screen. */
function Group({ heading, points, onOpenStudent }: GroupProps) {
  const headingId = useId();
  return (
    <li className={groupStyles.group}>
      <h2 id={headingId} className={groupStyles.heading}>
        {heading}
        <span className={styles.count}>{pointCountText(points.length)}</span>
      </h2>
      <ul aria-labelledby={headingId} className={styles.points}>
        {points.map(({ student, point, after }, index) => (
          <li key={index} className={styles.point}>
            <button
              type="button"
              className={groupStyles.name}
              onClick={() => {
                onOpenStudent(student.id);
              }}
            >
              {student.name}
            </button>{' '}
            <span>{point.text}</span>
            {after && <> {after}</>}
          </li>
        ))}
      </ul>
    </li>
  );
}
