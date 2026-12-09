import { describe, expect, it } from 'vitest';

import { shortDate } from './dates';

describe('dates', () => {
  it('writes a date in the short Danish format', () => {
    expect(shortDate('2026-12-09')).toBe('09-12-2026');
    expect(shortDate('2027-01-01')).toBe('01-01-2027');
  });
});
