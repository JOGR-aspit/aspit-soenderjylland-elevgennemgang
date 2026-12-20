// Danish text about staff that several screens show (features/staff.md).

const andList = new Intl.ListFormat('da', { type: 'conjunction' });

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
    ? 'Fokus: ingen valgt'
    : `Fokus: ${staffNamesText(staff)}`;
}
