import { describe, expect, it } from 'vitest';

import type { Student } from '../api';
import { groupBySemester, inSemesterOrder, sortByName } from './semesterGroups';

function student(name: string, semester: number | null): Student {
  return {
    id: 0,
    name,
    start: { term: 'august', year: 2025 },
    semester,
    archivedOn: null,
    current: true,
  };
}

const names = (students: Student[]) => students.map(({ name }) => name);

describe('semester groups', () => {
  it('sorts names with Danish rules, so Æ, Ø and Å come after Z', () => {
    const sorted = sortByName([
      student('Åse', 1),
      student('Øjvind', 1),
      student('Zenia', 1),
      student('Ærø', 1),
      student('anders', 1),
      student('Bo', 1),
    ]);

    expect(names(sorted)).toEqual([
      'anders',
      'Bo',
      'Zenia',
      'Ærø',
      'Øjvind',
      'Åse',
    ]);
  });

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
