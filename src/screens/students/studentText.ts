// Danish text for the Elever screen's form.

import type { NameProblem, Student } from '../../api';
import { nameTooLongText } from '../../text/names';
import { termText } from '../../text/students';
import type { MoveAction } from './StudentRow';

const andList = new Intl.ListFormat('da', { type: 'conjunction' });

/** What happened when a student was moved to or from the former students. */
export function movedText(action: MoveAction, name: string): string {
  switch (action) {
    case 'archive':
      return `${name} er flyttet til tidligere elever.`;
    case 'restore':
      return `${name} er flyttet tilbage til de nuværende elever.`;
  }
}

/** Why the typed name cannot be saved. */
export function nameProblemText(
  problem: NameProblem,
  maxChars: number,
): string {
  switch (problem) {
    case 'missing':
      return 'Skriv elevens navn.';
    case 'tooLong':
      return nameTooLongText(maxChars);
  }
}

/** The warning when other students have the name that was typed. It names
 * them as stored, which is how the staff know them. */
export function sameNameText(others: readonly Student[]): string {
  const [first] = others;
  if (!first) return '';
  const started = andList.format(others.map(({ start }) => termText(start)));
  if (others.length > 1) {
    return `Der er allerede ${String(others.length)} elever, der hedder ${first.name}. De startede ${started}.`;
  }
  const who = first.current ? 'en elev' : 'en tidligere elev';
  return `Der er allerede ${who}, der hedder ${first.name}. Eleven startede ${started}.`;
}
