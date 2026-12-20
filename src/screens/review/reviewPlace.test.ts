import { describe, expect, it } from 'vitest';

import type { Colour, ReviewStudent } from '../../api';
import { colours, entry, point } from '../../test/fixtures';
import { draftFor } from './drafts';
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
    expect(studentToOpen(students, 7, null)?.id).toBe(2);
  });

  it('goes by what the core counts as rated, not by Parathed', () => {
    const onlyReadiness = [
      student(1, 'green'),
      student(2, null, 'green'),
      student(3, 'red'),
    ];

    expect(studentToOpen(onlyReadiness, 7, null)?.id).toBe(2);
    expect(
      studentToOpen([student(1, 'green'), student(2, 'red')], 7, null)?.id,
    ).toBe(1);
  });

  it('is the first student when every student has a colour', () => {
    const done = [student(1, 'green'), student(2, 'yellow')];
    expect(studentToOpen(done, 7, null)?.id).toBe(1);
  });

  it('is the student who was open when the user left the screen', () => {
    expect(
      studentToOpen(students, 7, { reviewId: 7, studentId: 3, index: 2 })?.id,
    ).toBe(3);
  });

  it('is the next student if the one who was open is gone, or the previous one at the end', () => {
    const withoutThird = students.filter(({ id }) => id !== 3);
    expect(
      studentToOpen(withoutThird, 7, { reviewId: 7, studentId: 3, index: 2 })
        ?.id,
    ).toBe(4);

    const withoutLast = students.filter(({ id }) => id !== 4);
    expect(
      studentToOpen(withoutLast, 7, { reviewId: 7, studentId: 4, index: 3 })
        ?.id,
    ).toBe(3);
  });

  it('is the student chosen on another screen, before the one who was open', () => {
    expect(
      studentToOpen(
        students,
        7,
        { reviewId: 7, studentId: 3, index: 2 },
        { reviewId: 7, studentId: 1 },
      )?.id,
    ).toBe(1);
  });

  it('ignores a student chosen in another review, or one not in it', () => {
    const place = { reviewId: 7, studentId: 3, index: 2 };
    expect(
      studentToOpen(students, 7, place, { reviewId: 6, studentId: 1 })?.id,
    ).toBe(3);
    expect(
      studentToOpen(students, 7, place, { reviewId: 7, studentId: 9 })?.id,
    ).toBe(3);
  });

  it('ignores a place in another review', () => {
    expect(
      studentToOpen(students, 8, { reviewId: 7, studentId: 3, index: 2 })?.id,
    ).toBe(2);
  });
});

describe('forgetting a deleted student', () => {
  it('drops what was typed about them and keeps the rest', () => {
    const typed = draftFor(entry('red', 'Sover dårligt.'));
    const memory = {
      reviewId: 7,
      studentId: 3,
      index: 2,
      drafts: new Map([
        [3, typed],
        [4, draftFor(null)],
      ]),
    };

    const after = forgetStudent(memory, 3);

    expect([...after.drafts.keys()]).toEqual([4]);
    expect(after.studentId).toBe(3);
    expect(memory.drafts.has(3)).toBe(true);
  });
});

describe('forgetting a deleted staff member', () => {
  it('drops them from every action point typed, and keeps the rest', () => {
    const typed = {
      ...entry('green', 'Trives.'),
      actionPoints: [point('Ring til mor', [1, 2]), point('Følg op', [1])],
    };
    const memory = {
      reviewId: 7,
      studentId: 3,
      index: 0,
      drafts: new Map([
        [3, draftFor(typed)],
        [4, draftFor(null)],
      ]),
    };

    const forgotten = forgetStaff(memory, 1);

    expect(
      forgotten.drafts
        .get(3)
        ?.actionPoints.map(({ text, staff }) => ({ text, staff })),
    ).toEqual([
      { text: 'Ring til mor', staff: [2] },
      { text: 'Følg op', staff: [] },
      { text: '', staff: [] },
    ]);
    expect(forgotten.drafts.get(3)?.wellbeing.text).toBe('Trives.');
    expect(forgotten.studentId).toBe(3);
  });
});
