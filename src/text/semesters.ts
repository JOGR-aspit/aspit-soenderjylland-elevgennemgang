/** For example "3. semester" (DESIGN.md Typography). */
export function semesterTitle(semester: number): string {
  return `${String(semester)}. semester`;
}

/** In place of a semester on a review's date, for a student whose start
 * term was moved to after it. */
export const NOT_STARTED_ON_REVIEW_DATE = 'Ikke startet på gennemgangens dato';

/** In place of a semester on a vurdering's date, for a student whose start
 * term was moved to after it. */
export const NOT_STARTED_ON_ENTRY_DATE = 'Ikke startet på vurderingens dato';
