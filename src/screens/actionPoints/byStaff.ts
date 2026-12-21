import type {
  ActionPoint,
  ActionPointList,
  StaffMember,
  StudentActionPoints,
} from '../../api';
import { sortByName } from '../byName';
import { inSemesterOrder } from '../semesterGroups';
import { chosenStaff } from '../staff/chosenStaff';

/** An action point in a student's latest vurdering, with the student. */
export interface StudentPoint {
  student: StudentActionPoints;
  point: ActionPoint;
}

/** An action point in a staff member's group, with the other staff
 * responsible for it, sorted by name. */
export interface StaffPoint extends StudentPoint {
  others: StaffMember[];
}

export interface StaffGroup {
  member: StaffMember;
  /** In Gennemgang's order, as by student. */
  points: StaffPoint[];
}

export interface ActionPointsByStaff {
  /** Each staff member responsible for an action point, sorted by name. */
  groups: StaffGroup[];
  /** The action points no one is responsible for, in Gennemgang's order. */
  withoutStaff: StudentPoint[];
}

/** The latest vurderinger's action points per staff member, as Handlinger
 * shows them with "Vis efter: Medarbejder" (features/staff.md). An action
 * point with several responsible staff is in each of their groups. A
 * staff member the list lacks, one deleted since, counts as no one. */
export function actionPointsByStaff(
  list: ActionPointList,
  staff: readonly StaffMember[],
): ActionPointsByStaff {
  const inOrder: (StudentPoint & { responsible: StaffMember[] })[] =
    inSemesterOrder(list.students).flatMap((student) =>
      student.actionPoints.map((point) => ({
        student,
        point,
        responsible: chosenStaff(staff, point.staff),
      })),
    );
  const groups = sortByName(staff).flatMap((member) => {
    const points = inOrder
      .filter(({ responsible }) => responsible.includes(member))
      .map(({ student, point, responsible }) => ({
        student,
        point,
        others: responsible.filter((other) => other !== member),
      }));
    return points.length > 0 ? [{ member, points }] : [];
  });
  return {
    groups,
    withoutStaff: inOrder
      .filter(({ responsible }) => responsible.length === 0)
      .map(({ student, point }) => ({ student, point })),
  };
}
