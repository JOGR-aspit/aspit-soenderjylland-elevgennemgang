import { describe, expect, it } from 'vitest';

import type { Student } from '../api';
import { groupBySemester, inSemesterOrder } from './semesterGroups';

function student(name: string, semester: number | null): Student {
  return {
    id: 0,
    name,
    start: { term: 'august', year: 2025 },
    semester,
    archivedOn: null,
    current: true,
    focus: [],
  };
}

const names = (students: Student[]) => students.map(({ name }) => name);

describe('semester groups', () => {
  it('puts semester 1 first and the students who have not started last', () => {
    const groups = groupBySemester(
      [
        student('Cecilie', 10),
        student('Ny', null),
        student('Bo', 2),
        student('Anna', 2),
        student('Dorte', 1),
      ],
      'Starter senere',
    );

    expect(groups.map(({ title }) => title)).toEqual([
      '1. semester',
      '2. semester',
      '10. semester',
      'Starter senere',
    ]);
    expect(names(groups[1]?.students ?? [])).toEqual(['Anna', 'Bo']);
  });

  it('puts students in the order of their groups, without the groups', () => {
    const ordered = inSemesterOrder([
      student('Cecilie', 10),
      student('Ny', null),
      student('Bo', 2),
      student('Åse', 1),
      student('Anna', 2),
      student('Dorte', 1),
    ]);

    expect(names(ordered)).toEqual([
      'Dorte',
      'Åse',
      'Anna',
      'Bo',
      'Cecilie',
      'Ny',
    ]);
  });
});
