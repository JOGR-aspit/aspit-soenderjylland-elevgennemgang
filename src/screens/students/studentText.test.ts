import { describe, expect, it } from 'vitest';

import type { Student } from '../../api';
import { sameNameText } from './studentText';

function student(overrides: Partial<Student>): Student {
  return {
    id: 1,
    name: 'Laura Due',
    start: { term: 'january', year: 2023 },
    semester: 8,
    archivedOn: null,
    current: true,
    ...overrides,
  };
}

describe('the same-name warning', () => {
  it('says when the other student with the same name is a former student', () => {
    expect(
      sameNameText([student({ archivedOn: '2025-12-19', current: false })]),
    ).toBe(
      'Der er allerede en tidligere elev, der hedder Laura Due. Eleven startede januar 2023.',
    );
  });
});
