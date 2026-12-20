import { useEffect, useRef, useState, type RefObject } from 'react';

import {
  saveEntry,
  type EntryLimits,
  type LatestReview,
  type Review,
} from '../../api';
import type { Saver } from '../../components/useSaver';
import { NOT_STARTED_ON_REVIEW_DATE } from '../../text/semesters';
import { groupBySemester } from '../semesterGroups';
import { CurrentStudent } from './CurrentStudent';
import { draftFor, entryFrom, type Draft } from './drafts';
import type { CursorStart } from './EntryEditor';
import { ReviewDateDialog } from './ReviewDateDialog';
import {
  studentToOpen,
  type ReviewMemory,
  type StudentInReview,
} from './reviewPlace';
import { ReviewStudentList } from './ReviewStudentList';
import { NO_STUDENTS_IN_REVIEW } from './reviewText';
import { ReviewToolbar } from './ReviewToolbar';
import styles from './ReviewView.module.css';
import { useReviewShortcuts } from './useReviewShortcuts';

interface ReviewViewProps {
  /** The review's heading, which takes focus after "Prøv igen" when no
   * student's Trivsel text does. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  latest: LatestReview;
  today: string;
  limits: EntryLimits;
  saver: Pick<Saver, 'save' | 'saveSoon' | 'flush'>;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  /** The student chosen on Handlinger, to open with the cursor in their
   * first action point. */
  openAt: StudentInReview | null;
  /** False when the student the screen opens at gets no cursor, because
   * the shell put focus elsewhere. */
  takesFocus: boolean;
  /** Called when the user leaves the screen, with what to keep. */
  onLeave: (memory: ReviewMemory) => void;
  onShowHistory: (studentId: number) => void;
  /** A review started today would have students. */
  canStart: boolean;
  onStartNew: () => void;
}

/** The latest review, one student at a time (features/review.md Record a
 * student). The typed entries live here while the screen is open; each
 * change goes to the core within the second, and the core's answer updates
 * the student list. */
export function ReviewView({
  headingRef,
  latest,
  today,
  limits,
  saver,
  memory,
  openAt,
  takesFocus,
  onLeave,
  onShowHistory,
  canStart,
  onStartNew,
}: ReviewViewProps) {
  const [review, setReview] = useState<Review>(latest.review);
  const [remembered] = useState(() =>
    memory?.reviewId === latest.review.id ? memory : null,
  );
  // What was typed comes before the core's copy, which lacks any change
  // that could not be saved.
  const [drafts, setDrafts] = useState(
    () =>
      new Map(
        latest.entries.map((each) => [
          each.studentId,
          remembered?.drafts.get(each.studentId) ?? draftFor(each.entry),
        ]),
      ),
  );
  const [earlier] = useState(
    () =>
      new Map(
        latest.entries.map((each) => [
          each.studentId,
          { previous: each.previous, strip: each.strip },
        ]),
      ),
  );
  const groups = groupBySemester(review.students, NOT_STARTED_ON_REVIEW_DATE);
  const ordered = groups.flatMap((group) => group.students);
  const [currentId, setCurrentId] = useState(
    () => studentToOpen(ordered, review.id, remembered, openAt)?.id,
  );
  /** Where the cursor starts for the student the screen opens at: in the
   * first action point of the student chosen on Handlinger to correct
   * them, or nowhere when the shell put focus elsewhere. Every student
   * opened after that gets it in the Trivsel text. */
  const [opening, setOpening] = useState<{
    studentId: number | undefined;
    cursor: CursorStart;
  } | null>(() => {
    if (openAt?.reviewId === review.id) {
      return { studentId: openAt.studentId, cursor: 'actionPoints' };
    }
    return takesFocus ? null : { studentId: currentId, cursor: 'none' };
  });
  const [changingDate, setChangingDate] = useState(false);

  const index = ordered.findIndex(({ id }) => id === currentId);
  const current = ordered[index];
  const draft = current ? (drafts.get(current.id) ?? draftFor(null)) : null;

  const kept = useRef<ReviewMemory | null>(null);
  useEffect(() => {
    kept.current =
      currentId === undefined
        ? null
        : { reviewId: review.id, studentId: currentId, index, drafts };
  }, [review.id, currentId, index, drafts]);
  useEffect(
    () => () => {
      if (kept.current) onLeave(kept.current);
    },
    [onLeave],
  );

  function open(studentId: number | undefined) {
    if (studentId === undefined || studentId === currentId) return;
    // The student being left is saved now rather than within the second.
    void saver.flush();
    setOpening(null);
    setCurrentId(studentId);
  }

  function change(studentId: number, next: Draft, now: boolean) {
    setDrafts((all) => new Map(all).set(studentId, next));
    const write = async () => {
      setReview(await saveEntry(review.id, studentId, entryFrom(next)));
    };
    const key = `entry ${String(review.id)} ${String(studentId)}`;
    if (now) void saver.save(write, key);
    else saver.saveSoon(write, key);
  }

  useReviewShortcuts({
    onColour: (scale, colour) => {
      if (current && draft) {
        const rating = draft[scale];
        const chosen = rating.colour === colour ? null : colour;
        change(
          current.id,
          { ...draft, [scale]: { ...rating, colour: chosen } },
          true,
        );
      }
    },
    onNext: () => {
      open(ordered[index + 1]?.id);
    },
    onPrevious: () => {
      open(index > 0 ? ordered[index - 1]?.id : undefined);
    },
    onHistory: () => {
      if (current) onShowHistory(current.id);
    },
  });

  return (
    <div className={styles.view}>
      <ReviewToolbar
        headingRef={headingRef}
        heldOn={review.heldOn}
        canStart={canStart}
        onChangeDate={() => {
          setChangingDate(true);
        }}
        onStartNew={onStartNew}
      />
      <ReviewStudentList
        review={review}
        groups={groups}
        currentId={currentId}
        onSelect={open}
      />
      {current && draft ? (
        <CurrentStudent
          student={current}
          heldOn={review.heldOn}
          draft={draft}
          earlier={earlier.get(current.id)}
          limits={limits}
          cursorIn={
            opening?.studentId === current.id ? opening.cursor : 'wellbeing'
          }
          onChange={(next, now) => {
            change(current.id, next, now);
          }}
          onShowHistory={() => {
            onShowHistory(current.id);
          }}
        />
      ) : (
        <p className={styles.empty}>{NO_STUDENTS_IN_REVIEW}</p>
      )}
      {changingDate && (
        <ReviewDateDialog
          review={review}
          today={today}
          save={saver.save}
          onChanged={setReview}
          onClose={() => {
            setChangingDate(false);
          }}
        />
      )}
    </div>
  );
}
