import { CalendarDays } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import {
  saveEntry,
  type EntryLimits,
  type LatestReview,
  type Review,
} from '../../api';
import { Button } from '../../components/Button';
import type { Saver } from '../../components/useSaver';
import { longDate } from '../../text/dates';
import { semesterTitle } from '../../text/semesters';
import { groupBySemester } from '../semesterGroups';
import { draftFor, entryFrom, type Draft } from './drafts';
import { EntryEditor } from './EntryEditor';
import { PreviousEntryPanel } from './PreviousEntryPanel';
import { ReviewDateDialog } from './ReviewDateDialog';
import { studentToOpen, type ReviewMemory } from './reviewPlace';
import { ReviewStudentList } from './ReviewStudentList';
import {
  NOT_STARTED_ON_REVIEW_DATE,
  NO_STUDENTS_IN_REVIEW,
} from './reviewText';
import styles from './ReviewView.module.css';
import { useReviewShortcuts } from './useReviewShortcuts';

interface ReviewViewProps {
  latest: LatestReview;
  today: string;
  limits: EntryLimits;
  saver: Pick<Saver, 'save' | 'saveSoon' | 'flush'>;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  /** Called when the user leaves the screen, with what to keep. */
  onLeave: (memory: ReviewMemory) => void;
  onStartNew: () => void;
}

/** The latest review, one student at a time (features/review.md Record a
 * student). The typed entries live here while the screen is open; each
 * change goes to the core within the second, and the core's answer updates
 * the student list. */
export function ReviewView({
  latest,
  today,
  limits,
  saver,
  memory,
  onLeave,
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
  const [previous] = useState(
    () =>
      new Map(latest.entries.map((each) => [each.studentId, each.previous])),
  );
  const groups = groupBySemester(review.students, NOT_STARTED_ON_REVIEW_DATE);
  const ordered = groups.flatMap((group) => group.students);
  const [currentId, setCurrentId] = useState(
    () => studentToOpen(ordered, review.id, remembered)?.id,
  );
  const [changingDate, setChangingDate] = useState(false);
  const nameId = useId();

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
    onColour: (colour) => {
      if (current && draft) {
        const chosen = draft.colour === colour ? null : colour;
        change(current.id, { ...draft, colour: chosen }, true);
      }
    },
    onNext: () => {
      open(ordered[index + 1]?.id);
    },
    onPrevious: () => {
      open(index > 0 ? ordered[index - 1]?.id : undefined);
    },
  });

  return (
    <div className={styles.view}>
      <div className={styles.toolbar}>
        <h1 className={styles.title}>Gennemgang {longDate(review.heldOn)}</h1>
        <Button
          variant="quiet"
          icon={<CalendarDays aria-hidden="true" />}
          onClick={() => {
            setChangingDate(true);
          }}
        >
          Ret dato
        </Button>
        <Button className={styles.startNew} onClick={onStartNew}>
          Start ny gennemgang
        </Button>
      </div>
      <ReviewStudentList
        review={review}
        groups={groups}
        currentId={currentId}
        onSelect={open}
      />
      {current && draft ? (
        <section className={styles.student} aria-labelledby={nameId}>
          <div className={styles.studentHeading}>
            <h2 id={nameId} className={styles.name}>
              {current.name}
            </h2>
            <p className={styles.semester}>
              {current.semester === null
                ? NOT_STARTED_ON_REVIEW_DATE
                : semesterTitle(current.semester)}
            </p>
          </div>
          <div className={styles.columns}>
            <PreviousEntryPanel previous={previous.get(current.id) ?? null} />
            <section aria-label="Ny vurdering" className={styles.newEntry}>
              <h3 className={styles.columnTitle}>Ny vurdering</h3>
              <EntryEditor
                studentId={current.id}
                draft={draft}
                limits={limits}
                onChange={(next, now) => {
                  change(current.id, next, now);
                }}
              />
            </section>
          </div>
        </section>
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
