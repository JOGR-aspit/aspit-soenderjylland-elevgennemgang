import { describe, expect, it } from 'vitest';

import type { Student } from '../api';
import { formerSinceText, startText } from './students';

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

describe('student text', () => {
  it('says when a student started, or when they will start', () => {
    expect(startText(student({}))).toBe('Startede januar 2023');
    expect(
      startText(
        student({ start: { term: 'august', year: 2027 }, semester: null }),
      ),
    ).toBe('Starter august 2027');
  });

  it('says since when a student is a former student', () => {
    expect(formerSinceText('2025-12-19')).toBe(
      'Tidligere elev siden 19-12-2025',
    );
  });
});
