// Danish text for the review screen (features/review.md).

import type { DateProblem, Progress } from '../../api';
import { longDate } from '../../text/dates';

/** Under a student whose entry has no Trivsel colour. Parathed may be left
 * out, so nothing marks it. */
export const LACKS_WELLBEING = 'Mangler trivsel';

/** Why a new review cannot start (features/review.md Empty States). */
export const NO_STUDENTS_TO_REVIEW =
  'Der er ingen elever at gennemgå. Tilføj elever under Elever.';

export const NO_STUDENTS_IN_REVIEW = 'Der er ingen elever i denne gennemgang.';

/** The progress line above the student list. It counts Trivsel colours
 * and says when every student has one, because there is no separate
 * finish step. */
export function progressText({ coloured, total, complete }: Progress): string {
  if (total === 0) return NO_STUDENTS_IN_REVIEW;
  if (complete) {
    return total === 1
      ? 'Eleven har en farve for trivsel'
      : `Alle ${String(total)} elever har en farve for trivsel`;
  }
  const students = total === 1 ? 'elev' : 'elever';
  return `${String(coloured)} af ${String(total)} ${students} har en farve for trivsel`;
}

export function dateProblemText(
  problem: DateProblem,
  earliest: string | null,
): string {
  switch (problem) {
    case 'afterToday':
      return 'Datoen kan ikke ligge efter i dag.';
    case 'beforeEarlier':
      return earliest
        ? `Datoen kan ikke ligge før ${longDate(earliest)}, hvor den forrige gennemgang blev holdt.`
        : 'Datoen kan ikke ligge før den forrige gennemgang.';
    case 'noStudents':
      return 'Der er ingen elever at gennemgå på den dato.';
  }
}

export const MISSING_DATE = 'Skriv en dato.';

const numbers = new Intl.NumberFormat('da');

/** Under a scale's name when its text is full, where there is room for a
 * few words: "Højst 2.000 tegn." The field stops further typing. */
export function shortLimitText(maxChars: number): string {
  return `Højst ${numbers.format(maxChars)} tegn.`;
}

/** Shown when a field is full, for example "En handling kan højst have 300
 * tegn." The field stops further typing. */
export function limitText(maxChars: number, field: string): string {
  return `${field} kan højst have ${numbers.format(maxChars)} tegn.`;
}
