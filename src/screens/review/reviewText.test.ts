import { describe, expect, it } from 'vitest';

import {
  dateProblemText,
  limitText,
  progressText,
  shortLimitText,
} from './reviewText';

describe('review text', () => {
  it('says how many students have a Trivsel colour, and when all have', () => {
    expect(progressText({ coloured: 18, total: 25, complete: false })).toBe(
      '18 af 25 elever har en farve for trivsel',
    );
    expect(progressText({ coloured: 25, total: 25, complete: true })).toBe(
      'Alle 25 elever har en farve for trivsel',
    );
    expect(progressText({ coloured: 0, total: 1, complete: false })).toBe(
      '0 af 1 elev har en farve for trivsel',
    );
    expect(progressText({ coloured: 1, total: 1, complete: true })).toBe(
      'Eleven har en farve for trivsel',
    );
    expect(progressText({ coloured: 0, total: 0, complete: false })).toBe(
      'Der er ingen elever i denne gennemgang.',
    );
  });

  it('explains why a date cannot be used', () => {
    expect(dateProblemText('afterToday', null)).toBe(
      'Datoen kan ikke ligge efter i dag.',
    );
    expect(dateProblemText('beforeEarlier', '2026-08-12')).toBe(
      'Datoen kan ikke ligge før 12. august 2026, hvor den forrige gennemgang blev holdt.',
    );
    expect(dateProblemText('noStudents', null)).toBe(
      'Der er ingen elever at gennemgå på den dato.',
    );
  });

  it('says how long a field may be, with Danish thousands', () => {
    expect(limitText(300, 'En handling')).toBe(
      'En handling kan højst have 300 tegn.',
    );
    expect(shortLimitText(2000)).toBe('Højst 2.000 tegn.');
  });
});
