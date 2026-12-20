import type { StaffMember } from '../../api';
import { sortByName } from '../byName';

/** The staff members with the given IDs, as the core sends Fokus and
 * responsible staff, sorted by name (features/staff.md). An ID the list
 * lacks, a staff member deleted since, is left out. */
export function chosenStaff(
  staff: readonly StaffMember[],
  ids: readonly number[],
): StaffMember[] {
  return sortByName(staff.filter(({ id }) => ids.includes(id)));
}
