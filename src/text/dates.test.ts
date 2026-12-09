import { describe, expect, it } from 'vitest';

import { longDate, shortDate } from './dates';

describe('dates', () => {
  it('writes a date in the short Danish format', () => {
    expect(shortDate('2026-12-09')).toBe('09-12-2026');
    expect(shortDate('2027-01-01')).toBe('01-01-2027');
  });

  it('writes a date in the long Danish format', () => {
    expect(longDate('2026-12-09')).toBe('9. december 2026');
    expect(longDate('2027-01-01')).toBe('1. januar 2027');
    expect(longDate('2026-08-12')).toBe('12. august 2026');
  });
});
