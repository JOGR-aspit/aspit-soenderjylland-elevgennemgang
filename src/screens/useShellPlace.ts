import { useEffect, useRef, useState } from 'react';

import type { ScreenName } from '../components/MainNav';
import type { StudentInReview } from './review/reviewPlace';

/** A screen opened in place of the current one, which the navigation still
 * marks (ARCHITECTURE.md, "A sub-screen replaces its screen"): a student's
 * history, or the staff list opened from Indstillinger. */
export type SubScreen =
  { name: 'history'; studentId: number } | { name: 'staff' };

/** Where focus goes when the screen opens again after a sub-screen: the
 * student whose history was closed, or the settings button the staff list
 * was opened from. */
export type ReturnTo =
  { to: 'student'; studentId: number } | { to: 'settings' };

/** Where the user is in the main window: the current screen, a sub-screen
 * open in its place, and where a screen should open (ARCHITECTURE.md
 * Reading). Every move sends what is waiting first, with `flush`. */
export function useShellPlace(flush: () => Promise<boolean>) {
  const [screen, setScreen] = useState<ScreenName>('review');
  /** Drawn in place of `screen` while it is open. */
  const [subScreen, setSubScreen] = useState<SubScreen | null>(null);
  /** Set when a sub-screen was just closed, so focus goes back where the
   * user left it. */
  const [returnTo, setReturnTo] = useState<ReturnTo | null>(null);
  /** The student chosen on Handlinger, whom the review screen opens at. */
  const [reviewAt, setReviewAt] = useState<StudentInReview | null>(null);
  /** Elever opens after a student was deleted, and says so. */
  const [studentDeleted, setStudentDeleted] = useState(false);
  /** The settings button, which stays in the header while the screens
   * change. */
  const settingsRef = useRef<HTMLButtonElement>(null);
  const backToSettings = returnTo?.to === 'settings';

  // Back from the staff list, focus goes to the button it was opened from.
  useEffect(() => {
    if (backToSettings) settingsRef.current?.focus();
  }, [backToSettings]);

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

  function showStaff() {
    showSubScreen({ name: 'staff' });
  }

  function closeSubScreen() {
    if (subScreen === null) return;
    setReturnTo(
      subScreen.name === 'history'
        ? { to: 'student', studentId: subScreen.studentId }
        : { to: 'settings' },
    );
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
    /** The student whose history was just closed, whose row takes focus. */
    returnToStudent: returnTo?.to === 'student' ? returnTo.studentId : null,
    backToSettings,
    settingsRef,
    reviewAt,
    studentDeleted,
    showScreen,
    showReviewAt,
    showHistory,
    showStaff,
    closeSubScreen,
    showStudentDeleted,
  };
}
