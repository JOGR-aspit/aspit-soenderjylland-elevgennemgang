import { useState } from 'react';

import type { Scale } from '../api';
import type { ActionPointsBy } from './actionPoints/ActionPointsScreen';
import {
  forgetStaff,
  forgetStudent,
  type ReviewMemory,
} from './review/reviewPlace';

/** What screens keep while the window is open, never in the file or the
 * configuration: where the review screen was and what was typed there,
 * the overview's scale, so every meeting starts on Trivsel
 * (features/trivsel-and-parathed.md), and how Handlinger is read, by
 * student when the app starts (features/staff.md). */
export function useScreenMemory() {
  const [review, setReview] = useState<ReviewMemory | null>(null);
  const [overviewScale, setOverviewScale] = useState<Scale>('wellbeing');
  const [actionPointsBy, setActionPointsBy] =
    useState<ActionPointsBy>('student');

  /** Nothing typed about a deleted student stays in the window. */
  function forgetDeletedStudent(studentId: number) {
    setReview((memory) => memory && forgetStudent(memory, studentId));
  }

  /** A deleted staff member leaves every action point typed. */
  function forgetDeletedStaff(staffId: number) {
    setReview((memory) => memory && forgetStaff(memory, staffId));
  }

  return {
    review,
    setReview,
    overviewScale,
    setOverviewScale,
    actionPointsBy,
    setActionPointsBy,
    forgetDeletedStudent,
    forgetDeletedStaff,
  };
}
