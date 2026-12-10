import { describe, expect, it } from 'vitest';

import { semesterTitle } from './semesters';

describe('semester text', () => {
  it('names a semester with an ordinal number', () => {
    expect(semesterTitle(1)).toBe('1. semester');
    expect(semesterTitle(10)).toBe('10. semester');
  });
});
