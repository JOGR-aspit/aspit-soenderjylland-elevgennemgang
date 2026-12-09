// Danish text for the review screen (features/review.md).

import type { Colour, DateProblem, Progress } from '../../api';
import { longDate } from '../../text/dates';

export const COLOUR_NAMES: Record<Colour, string> = {
  green: 'Grøn',
  yellow: 'Gul',
  red: 'Rød',
};

/** The accessible name of a status swatch: the colour and the date of the
 * review it is from (DESIGN.md Accessibility of Colour). */
export function swatchLabel(colour: Colour | null, heldOn: string): string {
  const name = colour ? COLOUR_NAMES[colour] : 'Ingen farve';
  return `${name}, ${longDate(heldOn)}`;
}

export const NOT_STARTED_ON_REVIEW_DATE = 'Ikke startet på gennemgangens dato';

export const LACKS_COLOUR = 'Mangler farve';

/** Why a new review cannot start (features/review.md Empty States). */
export const NO_STUDENTS_TO_REVIEW =
  'Der er ingen elever at gennemgå. Tilføj elever under Elever.';

export const NO_STUDENTS_IN_REVIEW = 'Der er ingen elever i denne gennemgang.';

/** The progress line above the student list. It says when every student
 * has a colour, because there is no separate finish step. */
export function progressText({ coloured, total, complete }: Progress): string {
  if (total === 0) return NO_STUDENTS_IN_REVIEW;
  if (complete) {
    return total === 1
      ? 'Eleven har en farve'
      : `Alle ${String(total)} elever har en farve`;
  }
  const students = total === 1 ? 'elev' : 'elever';
  return `${String(coloured)} af ${String(total)} ${students} har en farve`;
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

/** Shown when a field is full, for example "En handling kan højst have 300
 * tegn." The field stops further typing. */
export function limitText(maxChars: number, field: string): string {
  return `${field} kan højst have ${numbers.format(maxChars)} tegn.`;
}
