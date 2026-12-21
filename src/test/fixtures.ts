// Data the interface tests build their fake core answers from.

import type {
  Period,
  ActionPoint,
  Colour,
  Colours,
  Entry,
  Rating,
  ReviewList,
  ReviewPage,
  ReviewStudent,
  SaveAnswer,
  StudentEntries,
} from '../api';
import { coloursOf } from '../components/scales';

/** A student without a colour on either scale. */
export const NO_COLOURS: Colours = { wellbeing: null, readiness: null };

/** The last 12 months up to the fixtures' today, 9 December 2026, as the
 * core gives a screen's colour graphs. */
export const LAST_YEAR: Period = { start: '2025-12-09', end: '2026-12-09' };

export function colours(
  wellbeing: Colour | null,
  readiness: Colour | null = null,
): Colours {
  return { wellbeing, readiness };
}

export function rating(colour: Colour | null, text = ''): Rating {
  return { colour, text };
}

/** An action point with the staff responsible for it. */
export function point(text: string, staff: number[] = []): ActionPoint {
  return { text, staff };
}

/** An entry with a Trivsel colour and text and, if given, a Parathed
 * rating, as most tests need. */
export function entry(
  colour: Colour | null,
  text: string,
  actionPoints: string[] = [],
  readiness: Rating = rating(null),
): Entry {
  return {
    wellbeing: rating(colour, text),
    readiness,
    actionPoints: actionPoints.map((text) => ({ text, staff: [] })),
  };
}

/** A student on the review screen without a vurdering today. */
export function reviewStudent(
  id: number,
  name: string,
  semester = 3,
): ReviewStudent {
  return {
    id,
    name,
    semester,
    colours: NO_COLOURS,
    lacksWellbeing: false,
    rated: false,
    canStart: true,
  };
}

/** What a test gives about a student's stored vurderinger. */
export type StoredFor = Partial<Omit<StudentEntries, 'studentId'>>;

function hasContent(entry: Entry): boolean {
  return (
    entry.wellbeing.colour !== null ||
    entry.wellbeing.text.trim() !== '' ||
    entry.readiness.colour !== null ||
    entry.readiness.text.trim() !== '' ||
    entry.actionPoints.length > 0
  );
}

/** A student as the core lists them, with the colours of `onToday`, their
 * vurdering dated today, if any. */
function listed(student: ReviewStudent, onToday: Entry | null): ReviewStudent {
  const stored = onToday !== null && hasContent(onToday);
  const colours = stored ? coloursOf(onToday) : NO_COLOURS;
  return {
    ...student,
    colours,
    lacksWellbeing: stored && colours.wellbeing === null,
    rated: colours.wellbeing !== null,
    canStart: !stored,
  };
}

function listOf(students: ReviewStudent[]): ReviewList {
  const coloured = students.filter(({ rated }) => rated).length;
  return {
    students,
    progress: {
      coloured,
      total: students.length,
      complete: students.length > 0 && coloured === students.length,
    },
  };
}

/** The same day a year before `day` (YYYY-MM-DD), as the core starts the
 * last 12 months; the fixtures' dates are never 29 February. */
function yearBefore(day: string): string {
  return `${String(Number(day.slice(0, 4)) - 1)}${day.slice(4)}`;
}

/** The review screen's page as the core builds it: a student whose latest
 * vurdering is dated `today` has its colours and cannot start another. */
export function reviewPageOf(
  students: ReviewStudent[],
  stored: Record<number, StoredFor> = {},
  today = '2026-12-09',
): ReviewPage {
  return {
    today,
    list: listOf(
      students.map((student) => {
        const latest = stored[student.id]?.latest ?? null;
        return listed(student, latest?.heldOn === today ? latest : null);
      }),
    ),
    entries: students.map(({ id }) => ({
      studentId: id,
      latest: stored[id]?.latest ?? null,
      previous: stored[id]?.previous ?? null,
      swatches: stored[id]?.swatches ?? [],
      focus: stored[id]?.focus ?? [],
    })),
    period: { start: yearBefore(today), end: today },
    limits: { textMaxChars: 2000, actionPointMaxChars: 300 },
  };
}

/** The core's answer to a save: the student list after it, and whether the
 * vurdering is stored, which it is while anything is typed in it. */
export function answerAfterSave(
  list: ReviewList,
  studentId: number,
  heldOn: string,
  entry: Entry,
  today: string,
): SaveAnswer {
  return {
    list: listAfterSave(list, studentId, heldOn, entry, today),
    stored: hasContent(entry),
  };
}

/** The student list a save answers with, as the core works it out: the
 * saved student's colours follow a vurdering dated `today`. */
export function listAfterSave(
  list: ReviewList,
  studentId: number,
  heldOn: string,
  entry: Entry,
  today: string,
): ReviewList {
  if (heldOn !== today) return list;
  return listOf(
    list.students.map((student) =>
      student.id === studentId ? listed(student, entry) : student,
    ),
  );
}
