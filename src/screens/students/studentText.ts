// Danish text about students, shared by the list and the form.

import type { StartTerm, Student, Term } from '../../api';
import { shortDate } from '../../text/dates';

const MONTHS: Record<Term, string> = { january: 'januar', august: 'august' };

/** For example "august 2025". */
export function termText({ term, year }: StartTerm): string {
  return `${MONTHS[term]} ${String(year)}`;
}

export function semesterTitle(semester: number): string {
  return `${String(semester)}. semester`;
}

export const STARTS_LATER = 'Starter senere';

/** When the student started, or will start if they have no semester yet. */
export function startText(student: Student): string {
  const verb = student.semester === null ? 'Starter' : 'Startede';
  return `${verb} ${termText(student.start)}`;
}

export function formerSinceText(archivedOn: string): string {
  return `Tidligere elev siden ${shortDate(archivedOn)}`;
}

const andList = new Intl.ListFormat('da', { type: 'conjunction' });

/** The warning when other students have the name that was typed. It names
 * them as stored, which is how the staff know them. */
export function sameNameText(others: readonly Student[]): string {
  const [first] = others;
  if (!first) return '';
  const started = andList.format(others.map(({ start }) => termText(start)));
  if (others.length > 1) {
    return `Der er allerede ${String(others.length)} elever, der hedder ${first.name}. De startede ${started}.`;
  }
  const who = first.archivedOn === null ? 'en elev' : 'en tidligere elev';
  return `Der er allerede ${who}, der hedder ${first.name}. Eleven startede ${started}.`;
}
