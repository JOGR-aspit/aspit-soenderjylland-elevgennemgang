// Danish text about staff that several screens show (features/staff.md).

const andList = new Intl.ListFormat('da', { type: 'conjunction' });

/** The word for staff with a special focus on a student. */
export const FOCUS = 'Fokus';

interface Named {
  name: string;
}

/** For example "Bo Ravn og Karen Søgaard", in the order given. */
export function staffNamesText(staff: readonly Named[]): string {
  return andList.format(staff.map(({ name }) => name));
}

/** The Fokus button's name and tooltip, which list everyone, also those
 * the button has no room for. */
export function focusText(staff: readonly Named[]): string {
  return staff.length === 0
    ? `${FOCUS}: ingen valgt`
    : `${FOCUS}: ${staffNamesText(staff)}`;
}

/** An Ansvarlig button's name, which lists everyone responsible for the
 * action point, or asks for them. */
export function responsibleText(staff: readonly Named[]): string {
  if (staff.length === 0) return 'Vælg ansvarlige';
  const word = staff.length === 1 ? 'Ansvarlig' : 'Ansvarlige';
  return `${word}: ${staffNamesText(staff)}`;
}
