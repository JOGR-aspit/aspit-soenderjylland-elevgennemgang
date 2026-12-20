import { useState } from 'react';

import type { Scale } from '../api';
import { forgetStudent, type ReviewMemory } from './review/reviewPlace';

/** What screens keep while the window is open, never in the file or the
 * configuration: where the review screen was and what was typed there,
 * and the overview's scale, so every meeting starts on Trivsel
 * (features/trivsel-and-parathed.md). */
export function useScreenMemory() {
  const [review, setReview] = useState<ReviewMemory | null>(null);
  const [overviewScale, setOverviewScale] = useState<Scale>('wellbeing');

  /** Nothing typed about a deleted student stays in the window. */
  function forgetDeletedStudent(studentId: number) {
    setReview((memory) => memory && forgetStudent(memory, studentId));
  }

  return {
    review,
    setReview,
    overviewScale,
    setOverviewScale,
    forgetDeletedStudent,
  };
}
