// Danish text for the staff list's form (features/staff.md), chosen by the
// outcome the core sends.

import type { InitialsProblem, NameProblem, StaffMember } from '../../api';
import { nameTooLongText } from '../../text/names';

/** Why the typed name cannot be saved. */
export function nameProblemText(
  problem: NameProblem,
  maxChars: number,
): string {
  switch (problem) {
    case 'missing':
      return 'Skriv medarbejderens navn.';
    case 'tooLong':
      return nameTooLongText(maxChars);
  }
}

/** Why the typed initials cannot be saved. */
export function initialsProblemText(
  problem: InitialsProblem,
  minLetters: number,
  maxLetters: number,
): string {
  switch (problem) {
    case 'missing':
      return 'Skriv medarbejderens initialer.';
    case 'invalid':
      return `Initialerne skal være ${String(minLetters)} til ${String(maxLetters)} bogstaver, uden tal og mellemrum.`;
  }
}

/** Another staff member has the initials that were typed. */
export function sameInitialsText(other: StaffMember): string {
  return `${other.name} har allerede initialerne ${other.initials}.`;
}
