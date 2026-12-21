import { describe, expect, it } from 'vitest';

import type { Colour, Entry, ReviewStudent } from '../../api';
import { colours, entry, point } from '../../test/fixtures';
import { draftFor } from './drafts';
import type { Editor } from './editors';
import { forgetStaff, forgetStudent, studentToOpen } from './reviewPlace';

/** A student with a Trivsel colour and, if given, a Parathed one. */
function student(
  id: number,
  colour: Colour | null = null,
  readiness: Colour | null = null,
): ReviewStudent {
  return {
    id,
    name: `Elev ${String(id)}`,
    semester: 1,
    colours: colours(colour, readiness),
    lacksWellbeing: false,
    // As the core decides it: a Trivsel colour.
    rated: colour !== null,
    canStart: true,
  };
}

describe('the student the review screen opens at', () => {
  const students = [
    student(1, 'green'),
    student(2),
    student(3, 'red'),
    student(4),
  ];

  it('is the first student without a colour when the review is opened anew', () => {
    expect(studentToOpen(students, null)?.id).toBe(2);
  });

  it('goes by what the core counts as rated, not by Parathed', () => {
    const onlyReadiness = [
      student(1, 'green'),
      student(2, null, 'green'),
      student(3, 'red'),
    ];

    expect(studentToOpen(onlyReadiness, null)?.id).toBe(2);
    expect(
      studentToOpen([student(1, 'green'), student(2, 'red')], null)?.id,
    ).toBe(1);
  });

  it('is the first student when every student has a colour', () => {
    const done = [student(1, 'green'), student(2, 'yellow')];
    expect(studentToOpen(done, null)?.id).toBe(1);
  });

  it('is the student who was open when the user left the screen', () => {
    expect(studentToOpen(students, { studentId: 3, index: 2 })?.id).toBe(3);
  });

  it('is the next student if the one who was open is gone, or the previous one at the end', () => {
    const withoutThird = students.filter(({ id }) => id !== 3);
    expect(studentToOpen(withoutThird, { studentId: 3, index: 2 })?.id).toBe(4);

    const withoutLast = students.filter(({ id }) => id !== 4);
    expect(studentToOpen(withoutLast, { studentId: 4, index: 3 })?.id).toBe(3);
  });

  it('is the student chosen on another screen, before the one who was open', () => {
    expect(studentToOpen(students, { studentId: 3, index: 2 }, 1)?.id).toBe(1);
  });

  it('ignores a chosen student who is not in the list', () => {
    expect(studentToOpen(students, { studentId: 3, index: 2 }, 9)?.id).toBe(3);
  });
});

/** An open editor with what was typed. */
const editing = (typed: Entry | null): Editor => ({
  heldOn: '2026-12-09',
  holds: 'new',
  draft: draftFor(typed),
  stored: typed !== null,
  changed: typed !== null,
});

describe('forgetting a deleted student', () => {
  it('drops their editor and keeps the rest', () => {
    const memory = {
      studentId: 3,
      index: 2,
      editors: new Map([
        [3, editing(entry('red', 'Sover dårligt.'))],
        [4, editing(null)],
      ]),
    };

    const after = forgetStudent(memory, 3);

    expect([...after.editors.keys()]).toEqual([4]);
    expect(after.studentId).toBe(3);
    expect(memory.editors.has(3)).toBe(true);
  });
});

describe('forgetting a deleted staff member', () => {
  it('drops them from every action point typed, and keeps the rest', () => {
    const typed = {
      ...entry('green', 'Trives.'),
      actionPoints: [point('Ring til mor', [1, 2]), point('Følg op', [1])],
    };
    const memory = {
      studentId: 3,
      index: 0,
      editors: new Map([
        [3, editing(typed)],
        [4, editing(null)],
      ]),
    };

    const forgotten = forgetStaff(memory, 1);

    const draft = forgotten.editors.get(3)?.draft;
    expect(
      draft?.actionPoints.map(({ text, staff }) => ({ text, staff })),
    ).toEqual([
      { text: 'Ring til mor', staff: [2] },
      { text: 'Følg op', staff: [] },
      { text: '', staff: [] },
    ]);
    expect(draft?.wellbeing.text).toBe('Trives.');
    expect(forgotten.editors.get(3)?.heldOn).toBe('2026-12-09');
    expect(forgotten.studentId).toBe(3);
  });
});
