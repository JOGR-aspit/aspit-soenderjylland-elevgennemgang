import { useState, type RefObject } from 'react';

import type { EntryLimits, LatestReview, Review, StaffMember } from '../../api';
import type { Saver } from '../../components/useSaver';
import { NOT_STARTED_ON_REVIEW_DATE } from '../../text/semesters';
import { groupBySemester } from '../semesterGroups';
import { chosenStaff } from '../staff/chosenStaff';
import { FocusPicker } from '../staff/FocusPicker';
import { CurrentStudent } from './CurrentStudent';
import { draftFor } from './drafts';
import type { CursorStart } from './EntryEditor';
import { ReviewDateDialog } from './ReviewDateDialog';
import {
  studentToOpen,
  type ReviewMemory,
  type StudentInReview,
} from './reviewPlace';
import { useDrafts, useKeepOnLeave } from './useDrafts';
import { useStudentFocus } from './useStudentFocus';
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
  /** Every staff member, for the chips of each student's Fokus. */
  staff: readonly StaffMember[];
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
  staff,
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
  const { remembered, drafts, change } = useDrafts({
    latest,
    memory,
    saver,
    onSaved: setReview,
  });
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
  const focus = useStudentFocus(latest, saver);

  const index = ordered.findIndex(({ id }) => id === currentId);
  const current = ordered[index];
  const draft = current ? (drafts.get(current.id) ?? draftFor(null)) : null;

  useKeepOnLeave(
    currentId === undefined
      ? null
      : { reviewId: review.id, studentId: currentId, index },
    drafts,
    onLeave,
  );

  function open(studentId: number | undefined) {
    if (studentId === undefined || studentId === currentId) return;
    // The student being left is saved now rather than within the second.
    void saver.flush();
    setOpening(null);
    setCurrentId(studentId);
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
    onFocus: focus.choose,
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
          focus={chosenStaff(staff, focus.focusOf(current.id))}
          onChooseFocus={focus.choose}
          onShowHistory={() => {
            onShowHistory(current.id);
          }}
        />
      ) : (
        <p className={styles.empty}>{NO_STUDENTS_IN_REVIEW}</p>
      )}
      {focus.choosing && current && (
        <FocusPicker
          studentName={current.name}
          staff={staff}
          chosen={focus.focusOf(current.id)}
          onChange={(chosen) => {
            focus.change(current.id, chosen);
          }}
          onClose={focus.close}
        />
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
