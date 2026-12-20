// Danish text for the staff list (features/staff.md), chosen by the
// outcome the core sends or formatted from a date or a count.

import type { InitialsProblem, NameProblem, StaffMember } from '../../api';
import { longDate } from '../../text/dates';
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

/** The picture chosen for a staff member cannot be made into a photo. */
export function unusablePictureText(maxMegabytes: number): string {
  return `Billedet kan ikke bruges. Vælg et JPG- eller PNG-billede på højst ${String(maxMegabytes)} MB.`;
}

/** Heads the latest review's action points the staff member is
 * responsible for. */
export function latestLossText(name: string, heldOn: string): string {
  return `${name} er ansvarlig for disse handlinger fra gennemgangen ${longDate(heldOn)}:`;
}

/** How many other action points lose the name, after the list of the
 * latest review's, or alone when that list is empty. */
export function otherLossText(count: number, afterList: boolean): string {
  const points = count === 1 ? 'handling' : 'handlinger';
  return afterList
    ? `Navnet fjernes også fra ${String(count)} ${count === 1 ? 'anden' : 'andre'} ${points}.`
    : `Navnet fjernes fra ${String(count)} ${points} i tidligere gennemgange eller hos tidligere elever.`;
}
