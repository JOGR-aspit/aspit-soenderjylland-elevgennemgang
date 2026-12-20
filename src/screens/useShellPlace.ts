import { useState } from 'react';

import type { ScreenName } from '../components/MainNav';
import type { StudentInReview } from './review/reviewPlace';

/** A screen opened in place of the current one, which the navigation still
 * marks (ARCHITECTURE.md, "A sub-screen replaces its screen"): a student's
 * history. */
export type SubScreen = { name: 'history'; studentId: number };

/** Where the user is in the main window: the current screen, a sub-screen
 * open in its place, and where a screen should open (ARCHITECTURE.md
 * Reading). Every move sends what is waiting first, with `flush`. */
export function useShellPlace(flush: () => Promise<boolean>) {
  const [screen, setScreen] = useState<ScreenName>('review');
  /** Drawn in place of `screen` while it is open. */
  const [subScreen, setSubScreen] = useState<SubScreen | null>(null);
  /** The student whose history was just closed, so `screen` can put focus
   * back where the user left it. */
  const [returnTo, setReturnTo] = useState<number | null>(null);
  /** The student chosen on Handlinger, whom the review screen opens at. */
  const [reviewAt, setReviewAt] = useState<StudentInReview | null>(null);
  /** Elever opens after a student was deleted, and says so. */
  const [studentDeleted, setStudentDeleted] = useState(false);

  function showScreen(next: ScreenName) {
    void flush();
    setSubScreen(null);
    setReturnTo(null);
    setReviewAt(null);
    setStudentDeleted(false);
    setScreen(next);
  }

  function showReviewAt(reviewId: number, studentId: number) {
    showScreen('review');
    setReviewAt({ reviewId, studentId });
  }

  function showSubScreen(next: SubScreen) {
    void flush();
    setReturnTo(null);
    // Back from the sub-screen, the review opens where the user left it,
    // and Elever says nothing about an earlier deletion.
    setReviewAt(null);
    setStudentDeleted(false);
    setSubScreen(next);
  }

  function showHistory(studentId: number) {
    showSubScreen({ name: 'history', studentId });
  }

  function closeSubScreen() {
    setReturnTo(subScreen?.studentId ?? null);
    setSubScreen(null);
  }

  /** The history's student is gone, so the user lands on Elever. */
  function showStudentDeleted() {
    showScreen('students');
    setStudentDeleted(true);
  }

  return {
    screen,
    subScreen,
    returnTo,
    reviewAt,
    studentDeleted,
    showScreen,
    showReviewAt,
    showHistory,
    closeSubScreen,
    showStudentDeleted,
  };
}
