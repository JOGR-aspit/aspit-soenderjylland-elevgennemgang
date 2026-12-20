// Danish text for the action point list (features/action-points.md).

import type { ActionPoint } from '../../api';
import { longDate } from '../../text/dates';

export const TITLE = 'Handlinger';

/** For example "Handlinger fra gennemgangen 9. december 2026". */
export function titleText(heldOn: string): string {
  return `${TITLE} fra gennemgangen ${longDate(heldOn)}`;
}

/** For example "12 handlinger for 8 elever". */
export function countText(
  students: readonly { actionPoints: readonly ActionPoint[] }[],
): string {
  const points = students.reduce(
    (sum, student) => sum + student.actionPoints.length,
    0,
  );
  const studentWord = students.length === 1 ? 'elev' : 'elever';
  return `${pointCountText(points)} for ${String(students.length)} ${studentWord}`;
}

/** For example "3 handlinger", the count in a staff member's group. */
export function pointCountText(points: number): string {
  return `${String(points)} ${points === 1 ? 'handling' : 'handlinger'}`;
}
