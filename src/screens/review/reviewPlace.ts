import type { ReviewStudent } from '../../api';
import type { Draft } from './drafts';

/** A student in a review, such as one chosen on Handlinger for the review
 * screen to open at. */
export interface StudentInReview {
  reviewId: number;
  studentId: number;
}

/** The student open on the review screen. `index` is their place in the
 * list, for when they are gone. */
export interface ReviewPlace extends StudentInReview {
  index: number;
}

/** What the review screen keeps while the user visits other screens: where
 * it was, and what was typed, which is what the screen shows even if some
 * of it could not be saved yet (features/review.md Saving). */
export interface ReviewMemory extends ReviewPlace {
  drafts: ReadonlyMap<number, Draft>;
}

/** The student the review screen opens at: the one chosen on another
 * screen (features/action-points.md); else the one who was open
 * (features/review.md), or the one now at their place in the list if they
 * are gone; otherwise the first student the core does not count as rated
 * yet, or the first. */
export function studentToOpen(
  students: readonly ReviewStudent[],
  reviewId: number,
  place: ReviewPlace | null,
  chosen: StudentInReview | null = null,
): ReviewStudent | undefined {
  if (chosen?.reviewId === reviewId) {
    const wanted = students.find(({ id }) => id === chosen.studentId);
    if (wanted) return wanted;
  }
  if (place?.reviewId === reviewId) {
    const wasOpen = students.find(({ id }) => id === place.studentId);
    return wasOpen ?? students[Math.min(place.index, students.length - 1)];
  }
  return students.find(({ rated }) => !rated) ?? students[0];
}

/** The memory without what was typed about a deleted student, so the
 * window keeps nothing about them (features/gdpr.md). Where the screen
 * was stays: `studentToOpen` moves on from a student who is gone. */
export function forgetStudent(
  memory: ReviewMemory,
  studentId: number,
): ReviewMemory {
  const drafts = new Map(memory.drafts);
  drafts.delete(studentId);
  return { ...memory, drafts };
}

/** The memory without a deleted staff member in any action point typed,
 * so a later save never sends them (features/staff.md). */
export function forgetStaff(
  memory: ReviewMemory,
  staffId: number,
): ReviewMemory {
  const drafts = new Map(
    [...memory.drafts].map(([studentId, draft]) => [
      studentId,
      {
        ...draft,
        actionPoints: draft.actionPoints.map((field) => ({
          ...field,
          staff: field.staff.filter((id) => id !== staffId),
        })),
      },
    ]),
  );
  return { ...memory, drafts };
}
