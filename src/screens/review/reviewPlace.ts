import type { ReviewStudent } from '../../api';
import type { Draft } from './drafts';

/** The student open on the review screen. `index` is their place in the
 * list, for when they are gone. */
export interface ReviewPlace {
  reviewId: number;
  studentId: number;
  index: number;
}

/** What the review screen keeps while the user visits other screens: where
 * it was, and what was typed, which is what the screen shows even if some
 * of it could not be saved yet (features/review.md Saving). */
export interface ReviewMemory extends ReviewPlace {
  drafts: ReadonlyMap<number, Draft>;
}

/** The student the review screen opens at (features/review.md): the one
 * who was open, or the one now at their place in the list if they are
 * gone; otherwise the first student without a colour, or the first. */
export function studentToOpen(
  students: readonly ReviewStudent[],
  reviewId: number,
  place: ReviewPlace | null,
): ReviewStudent | undefined {
  if (place?.reviewId === reviewId) {
    const wasOpen = students.find(({ id }) => id === place.studentId);
    return wasOpen ?? students[Math.min(place.index, students.length - 1)];
  }
  return students.find(({ colour }) => colour === null) ?? students[0];
}
