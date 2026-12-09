// Danish text about a student that several screens show.

import type { StartTerm, Student, Term } from '../api';
import { shortDate } from './dates';

const MONTHS: Record<Term, string> = { january: 'januar', august: 'august' };

/** For example "august 2025". */
export function termText({ term, year }: StartTerm): string {
  return `${MONTHS[term]} ${String(year)}`;
}

/** The group of current students who have not started yet. */
export const STARTS_LATER = 'Starter senere';

/** When the student started, or will start if they have no semester yet. */
export function startText(student: Student): string {
  const verb = student.semester === null ? 'Starter' : 'Startede';
  return `${verb} ${termText(student.start)}`;
}

export function formerSinceText(archivedOn: string): string {
  return `Tidligere elev siden ${shortDate(archivedOn)}`;
}
