import { useState } from 'react';

import type { ScreenName } from '../components/MainNav';
import type { StudentInReview } from './review/reviewPlace';

/** Where the user is in the main window: the current screen, a student's
 * history open in its place, and where a screen should open (ARCHITECTURE.md
 * Reading). Every move sends what is waiting first, with `flush`. */
export function useShellPlace(flush: () => Promise<boolean>) {
  const [screen, setScreen] = useState<ScreenName>('review');
  /** The student whose history is open in place of `screen`. */
  const [history, setHistory] = useState<number | null>(null);
  /** The student whose history was just closed, so `screen` can put focus
   * back where the user left it. */
  const [returnTo, setReturnTo] = useState<number | null>(null);
  /** The student chosen on Handlinger, whom the review screen opens at. */
  const [reviewAt, setReviewAt] = useState<StudentInReview | null>(null);
  /** Elever opens after a student was deleted, and says so. */
  const [studentDeleted, setStudentDeleted] = useState(false);

  function showScreen(next: ScreenName) {
    void flush();
    setHistory(null);
    setReturnTo(null);
    setReviewAt(null);
    setStudentDeleted(false);
    setScreen(next);
  }

  function showReviewAt(reviewId: number, studentId: number) {
    showScreen('review');
    setReviewAt({ reviewId, studentId });
  }

  function showHistory(studentId: number) {
    void flush();
    setReturnTo(null);
    // Back from the history, the review opens where the user left it, and
    // Elever says nothing about an earlier deletion.
    setReviewAt(null);
    setStudentDeleted(false);
    setHistory(studentId);
  }

  function closeHistory() {
    setReturnTo(history);
    setHistory(null);
  }

  /** The history's student is gone, so the user lands on Elever. */
  function showStudentDeleted() {
    showScreen('students');
    setStudentDeleted(true);
  }

  return {
    screen,
    history,
    returnTo,
    reviewAt,
    studentDeleted,
    showScreen,
    showReviewAt,
    showHistory,
    closeHistory,
    showStudentDeleted,
  };
}
