import { describe, expect, it } from 'vitest';

import type { Student } from '../../api';
import { movedText, nameProblemText, sameNameText } from './studentText';

const laura: Student = {
  id: 1,
  name: 'Laura Due',
  start: { term: 'january', year: 2023 },
  semester: 8,
  archivedOn: null,
  current: true,
  focus: [],
};

describe('the name problems', () => {
  it('asks for a name, or says how long it may be', () => {
    expect(nameProblemText('missing', 100)).toBe('Skriv elevens navn.');
    expect(nameProblemText('tooLong', 100)).toBe(
      'Navnet er for langt. Det må højst være 100 tegn.',
    );
  });
});

describe('the message after a move', () => {
  it('says where the student went', () => {
    expect(movedText('archive', 'Laura Due')).toBe(
      'Laura Due er flyttet til tidligere elever.',
    );
    expect(movedText('restore', 'Laura Due')).toBe(
      'Laura Due er flyttet tilbage til de nuværende elever.',
    );
  });
});

describe('the same-name warning', () => {
  it('says when the other student with the same name is a former student', () => {
    expect(
      sameNameText([{ ...laura, archivedOn: '2025-12-19', current: false }]),
    ).toBe(
      'Der er allerede en tidligere elev, der hedder Laura Due. Eleven startede januar 2023.',
    );
  });
});
