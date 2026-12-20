import { describe, expect, it } from 'vitest';

import { nameTooLongText } from './names';

describe('name text', () => {
  it('says how long a name may be', () => {
    expect(nameTooLongText(100)).toBe(
      'Navnet er for langt. Det må højst være 100 tegn.',
    );
  });
});
