import { describe, expect, it } from 'vitest';

import {
  initialsProblemText,
  nameProblemText,
  sameInitialsText,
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
      sameInitialsText({ id: 1, name: 'Karen Søgaard', initials: 'KASØ' }),
    ).toBe('Karen Søgaard har allerede initialerne KASØ.');
  });
});
