import type { ReviewStudent } from '../../api';
import type { Editor } from './editors';

/** The student open on the review screen. `index` is their place in the
 * list, for when they are gone. */
export interface ReviewPlace {
  studentId: number;
  index: number;
}

/** What the review screen keeps while the user visits other screens: where
 * it was, and the editors that are open with what was typed, which is what
 * the screen shows even if some of it could not be saved yet
 * (features/individual-reviews.md). */
export interface ReviewMemory extends ReviewPlace {
  editors: ReadonlyMap<number, Editor>;
}

/** The student the review screen opens at: the one chosen on another
 * screen (features/action-points.md); else the one who was open
 * (features/review.md), or the one now at their place in the list if they
 * are gone; otherwise the first student the core does not count as rated
 * today, or the first. */
export function studentToOpen(
  students: readonly ReviewStudent[],
  place: ReviewPlace | null,
  chosen: number | null = null,
): ReviewStudent | undefined {
  const wanted = students.find(({ id }) => id === chosen);
  if (wanted) return wanted;
  if (place) {
    const wasOpen = students.find(({ id }) => id === place.studentId);
    return wasOpen ?? students[Math.min(place.index, students.length - 1)];
  }
  return students.find(({ rated }) => !rated) ?? students[0];
}

/** The memory without the editor of a deleted student, so the window keeps
 * nothing about them (features/gdpr.md). Where the screen was stays:
 * `studentToOpen` moves on from a student who is gone. */
export function forgetStudent(
  memory: ReviewMemory,
  studentId: number,
): ReviewMemory {
  const editors = new Map(memory.editors);
  editors.delete(studentId);
  return { ...memory, editors };
}

/** The memory without a deleted staff member in any action point typed,
 * so a later save never sends them (features/staff.md). */
export function forgetStaff(
  memory: ReviewMemory,
  staffId: number,
): ReviewMemory {
  const editors = new Map(
    [...memory.editors].map(([studentId, editor]) => [
      studentId,
      {
        ...editor,
        draft: {
          ...editor.draft,
          actionPoints: editor.draft.actionPoints.map((field) => ({
            ...field,
            staff: field.staff.filter((id) => id !== staffId),
          })),
        },
      },
    ]),
  );
  return { ...memory, editors };
}
