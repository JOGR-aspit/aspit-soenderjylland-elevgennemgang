import { describe, expect, it } from 'vitest';

import {
  dateProblemText,
  limitText,
  progressText,
  shortLimitText,
} from './reviewText';

describe('review text', () => {
  it('says how many students have a Trivsel colour today, and when all have', () => {
    expect(progressText({ coloured: 18, total: 25, complete: false })).toBe(
      'I dag har 18 af 25 elever fået en farve for trivsel',
    );
    expect(progressText({ coloured: 25, total: 25, complete: true })).toBe(
      'I dag har alle 25 elever fået en farve for trivsel',
    );
    expect(progressText({ coloured: 0, total: 1, complete: false })).toBe(
      'I dag har 0 af 1 elev fået en farve for trivsel',
    );
    expect(progressText({ coloured: 1, total: 1, complete: true })).toBe(
      'I dag har eleven fået en farve for trivsel',
    );
  });

  it('explains why a vurdering cannot have a date', () => {
    expect(dateProblemText('afterToday', null)).toBe(
      'Datoen kan ikke ligge efter i dag.',
    );
    expect(dateProblemText('notAfterPrevious', '2026-08-12')).toBe(
      'Datoen skal ligge efter 12. august 2026, hvor elevens forrige vurdering er fra.',
    );
    expect(dateProblemText('notAfterPrevious', null)).toBe(
      'Datoen skal ligge efter elevens forrige vurdering.',
    );
  });

  it('says how long a field may be, with Danish thousands', () => {
    expect(limitText(300, 'En handling')).toBe(
      'En handling kan højst have 300 tegn.',
    );
    expect(shortLimitText(2000)).toBe('Højst 2.000 tegn.');
  });
});
