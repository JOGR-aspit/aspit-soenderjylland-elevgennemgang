// Danish text for the review screen (features/review.md).

import type { Progress } from '../../api';

/** Under a student whose vurdering from today has no Trivsel colour.
 * Parathed may be left out, so nothing marks it. */
export const LACKS_WELLBEING = 'Mangler trivsel';

/** The progress line above the student list. It counts the students with
 * a Trivsel colour today and says when every student has one, because a
 * meeting has no separate finish step. */
export function progressText({ coloured, total, complete }: Progress): string {
  if (complete) {
    return total === 1
      ? 'I dag har eleven fået en farve for trivsel'
      : `I dag har alle ${String(total)} elever fået en farve for trivsel`;
  }
  const students = total === 1 ? 'elev' : 'elever';
  return `I dag har ${String(coloured)} af ${String(total)} ${students} fået en farve for trivsel`;
}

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
