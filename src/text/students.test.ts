import { describe, expect, it } from 'vitest';

import type { Student } from '../api';
import { formerSinceText, startedAndLeftText, startText } from './students';

const laura: Student = {
  id: 1,
  name: 'Laura Due',
  start: { term: 'january', year: 2023 },
  semester: 8,
  archivedOn: null,
  current: true,
  focus: [],
};

function student(changes: Partial<Omit<Student, 'current' | 'archivedOn'>>) {
  return { ...laura, ...changes };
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

  it('says when a student started and, for a former student, when they left', () => {
    expect(startedAndLeftText(laura)).toBe('Startede januar 2023');
    expect(
      startedAndLeftText({
        ...laura,
        current: false,
        archivedOn: '2025-12-19',
      }),
    ).toBe('Startede januar 2023 · Tidligere elev siden 19-12-2025');
  });
});
