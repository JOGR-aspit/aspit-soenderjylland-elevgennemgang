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

  function showScreen(next: ScreenName) {
    void flush();
    setHistory(null);
    setReturnTo(null);
    setReviewAt(null);
    setScreen(next);
  }

  function showReviewAt(reviewId: number, studentId: number) {
    showScreen('review');
    setReviewAt({ reviewId, studentId });
  }

  function showHistory(studentId: number) {
    void flush();
    setReturnTo(null);
    // Back from the history, the review opens where the user left it.
    setReviewAt(null);
    setHistory(studentId);
  }

  function closeHistory() {
    setReturnTo(history);
    setHistory(null);
  }

  return {
    screen,
    history,
    returnTo,
    reviewAt,
    showScreen,
    showReviewAt,
    showHistory,
    closeHistory,
  };
}
