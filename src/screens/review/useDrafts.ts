import { useEffect, useRef, useState } from 'react';

import { saveEntry, type LatestReview, type Review } from '../../api';
import type { Saver } from '../../components/useSaver';
import { draftFor, entryFrom, type Draft } from './drafts';
import type { ReviewMemory, ReviewPlace } from './reviewPlace';

interface DraftsOptions {
  latest: LatestReview;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  saver: Pick<Saver, 'save' | 'saveSoon'>;
  /** Takes the review's student list each save answers with. */
  onSaved: (review: Review) => void;
}

/** What was typed in the latest review, per student (features/review.md
 * Saving). What was typed comes before the core's copy, which lacks any
 * change that could not be saved. Each change goes to the core within the
 * second, or at once with `now`, keyed by the student's entry. */
export function useDrafts({ latest, memory, saver, onSaved }: DraftsOptions) {
  const reviewId = latest.review.id;
  const [remembered] = useState(() =>
    memory?.reviewId === reviewId ? memory : null,
  );
  const [drafts, setDrafts] = useState(
    () =>
      new Map(
        latest.entries.map((each) => [
          each.studentId,
          remembered?.drafts.get(each.studentId) ?? draftFor(each.entry),
        ]),
      ),
  );

  function change(studentId: number, next: Draft, now: boolean) {
    setDrafts((all) => new Map(all).set(studentId, next));
    const write = async () => {
      onSaved(await saveEntry(reviewId, studentId, entryFrom(next)));
    };
    const key = `entry ${String(reviewId)} ${String(studentId)}`;
    if (now) void saver.save(write, key);
    else saver.saveSoon(write, key);
  }

  return { remembered, drafts, change };
}

/** Hands `onLeave` what the screen keeps when it goes away: where it was,
 * and what was typed. */
export function useKeepOnLeave(
  place: ReviewPlace | null,
  drafts: ReadonlyMap<number, Draft>,
  onLeave: (memory: ReviewMemory) => void,
) {
  const kept = useRef<ReviewMemory | null>(null);
  const { reviewId, studentId, index } = place ?? {};
  useEffect(() => {
    kept.current =
      reviewId === undefined || studentId === undefined || index === undefined
        ? null
        : { reviewId, studentId, index, drafts };
  }, [reviewId, studentId, index, drafts]);
  useEffect(
    () => () => {
      if (kept.current) onLeave(kept.current);
    },
    [onLeave],
  );
}
