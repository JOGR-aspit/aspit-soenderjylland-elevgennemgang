import { describe, expect, it } from 'vitest';

import { limitText, progressText, shortLimitText } from './reviewText';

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

  it('says how long a field may be, with Danish thousands', () => {
    expect(limitText(300, 'En handling')).toBe(
      'En handling kan højst have 300 tegn.',
    );
    expect(shortLimitText(2000)).toBe('Højst 2.000 tegn.');
  });
});
