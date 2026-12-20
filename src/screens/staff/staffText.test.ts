import { describe, expect, it } from 'vitest';

import {
  deleteTitle,
  focusLossText,
  initialsProblemText,
  latestLossText,
  noLossText,
  otherLossText,
  nameProblemText,
  sameInitialsText,
  unusablePictureText,
} from './staffText';

describe('the staff form text', () => {
  it('asks for a name, or says how long it may be', () => {
    expect(nameProblemText('missing', 100)).toBe('Skriv medarbejderens navn.');
    expect(nameProblemText('tooLong', 100)).toBe(
      'Navnet er for langt. Det må højst være 100 tegn.',
    );
  });

  it('asks for initials, or says what they may be', () => {
    expect(initialsProblemText('missing', 2, 4)).toBe(
      'Skriv medarbejderens initialer.',
    );
    expect(initialsProblemText('invalid', 2, 4)).toBe(
      'Initialerne skal være 2 til 4 bogstaver, uden tal og mellemrum.',
    );
  });

  it('names the staff member who has the initials', () => {
    expect(
      sameInitialsText({
        id: 1,
        name: 'Karen Søgaard',
        initials: 'KASØ',
        photo: null,
      }),
    ).toBe('Karen Søgaard har allerede initialerne KASØ.');
  });

  it('says which pictures can be used', () => {
    expect(unusablePictureText(20)).toBe(
      'Billedet kan ikke bruges. Vælg et JPG- eller PNG-billede på højst 20 MB.',
    );
  });

  it('says what deleting a staff member takes away', () => {
    expect(
      deleteTitle({
        id: 1,
        name: 'Karen Søgaard',
        initials: 'KASØ',
        photo: null,
      }),
    ).toBe('Slet Karen Søgaard (KASØ)?');
    expect(focusLossText('Karen Søgaard')).toBe('Karen Søgaard har fokus på:');
    expect(latestLossText('Karen Søgaard', '2026-12-09')).toBe(
      'Karen Søgaard er ansvarlig for disse handlinger fra gennemgangen 9. december 2026:',
    );
    expect(otherLossText(12, true)).toBe(
      'Navnet fjernes også fra 12 andre handlinger.',
    );
    expect(otherLossText(1, true)).toBe(
      'Navnet fjernes også fra 1 anden handling.',
    );
    expect(otherLossText(3, false)).toBe(
      'Navnet fjernes fra 3 handlinger i tidligere gennemgange eller hos tidligere elever.',
    );
    expect(noLossText('Karen Søgaard')).toBe(
      'Karen Søgaard har ikke fokus på nogen elever og er ikke ansvarlig for nogen handlinger.',
    );
  });
});
