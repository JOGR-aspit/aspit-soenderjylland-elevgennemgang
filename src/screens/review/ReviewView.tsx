import { useState, type RefObject } from 'react';

import type { ReviewList, ReviewPage, StaffMember } from '../../api';
import type { Saver } from '../../components/useSaver';
import { STARTS_LATER } from '../../text/students';
import { groupBySemester } from '../semesterGroups';
import { FocusPicker } from '../staff/FocusPicker';
import { CurrentStudent } from './CurrentStudent';
import type { CursorStart } from './EntryEditor';
import { studentToOpen, type ReviewMemory } from './reviewPlace';
import { ReviewStudentList } from './ReviewStudentList';
import styles from './ReviewView.module.css';
import { useEditors, useKeepOnLeave } from './useEditors';
import { useReviewShortcuts } from './useReviewShortcuts';
import { useStudentFocus } from './useStudentFocus';

interface ReviewViewProps {
  /** The screen's heading, which takes focus after "Prøv igen" when no
   * field of the student does. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  page: ReviewPage;
  /** Every staff member, for the chips of each student's Fokus. */
  staff: readonly StaffMember[];
  saver: Pick<Saver, 'save' | 'saveSoon' | 'flush'>;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  /** The student chosen on Handlinger, to open with the cursor in their
   * first action point. */
  openAt: number | null;
  /** False when the student the screen opens at gets no cursor, because
   * the shell put focus elsewhere. */
  takesFocus: boolean;
  /** Called when the user leaves the screen, with what to keep. */
  onLeave: (memory: ReviewMemory) => void;
  onShowHistory: (studentId: number) => void;
}

/** Every current student, one at a time (features/individual-reviews.md):
 * their latest vurdering, or the editor for a new one or for their latest,
 * which "Redigér vurdering" opens whatever its date.
 * The open editors and what was typed live here while the screen is open;
 * each change goes to the core within the second, and the core's answer
 * updates the student list. */
export function ReviewView({
  headingRef,
  page,
  staff,
  saver,
  memory,
  openAt,
  takesFocus,
  onLeave,
  onShowHistory,
}: ReviewViewProps) {
  const [list, setList] = useState<ReviewList>(page.list);
  const { editors, edit, start, change } = useEditors({
    page,
    memory,
    chosen: openAt,
    saver,
    onSaved: setList,
  });
  // Every student on the screen has started, so none is in the group of
  // students who start later.
  const groups = groupBySemester(list.students, STARTS_LATER);
  const ordered = groups.flatMap((group) => group.students);
  const [currentId, setCurrentId] = useState(
    () => studentToOpen(ordered, memory, openAt)?.id,
  );
  /** Where the cursor starts for the student the screen opens at: in the
   * first action point of the student chosen on Handlinger to correct
   * them, or nowhere when the shell put focus elsewhere. Every student
   * opened after that, and every vurdering started, gets it in the Trivsel
   * text, or on "Start ny vurdering" without the editor. */
  const [opening, setOpening] = useState<{
    studentId: number | undefined;
    cursor: CursorStart;
  } | null>(() => {
    if (openAt !== null && openAt === currentId) {
      return { studentId: openAt, cursor: 'actionPoints' };
    }
    return takesFocus ? null : { studentId: currentId, cursor: 'none' };
  });
  const focus = useStudentFocus(page.entries, saver);
  /** The student for whom "Start ny vurdering" was refused, because what
   * was typed in their latest vurdering could not be saved. */
  const [refused, setRefused] = useState<number | null>(null);

  const index = ordered.findIndex(({ id }) => id === currentId);
  const current = ordered[index];
  const editor = current ? (editors.get(current.id) ?? null) : null;

  useKeepOnLeave(
    currentId === undefined ? null : { studentId: currentId, index },
    editors,
    onLeave,
  );

  function open(studentId: number | undefined) {
    if (studentId === undefined || studentId === currentId) return;
    // The student being left is saved now rather than within the second.
    void saver.flush();
    setOpening(null);
    setRefused(null);
    setCurrentId(studentId);
  }

  /** "Start ny vurdering", when it is offered: the student has no
   * vurdering dated today and the editor holds no new one. */
  async function startNew() {
    if (!current || !current.canStart || editor?.holds === 'new') return;
    const studentId = current.id;
    // Before the editor opens, so its Trivsel text takes the cursor.
    setOpening(null);
    setRefused((await start(studentId)) ? null : studentId);
  }

  function editLatest() {
    if (!current) return;
    setOpening(null);
    edit(current.id);
  }

  useReviewShortcuts({
    onColour: (scale, colour) => {
      if (current && editor) {
        const rating = editor.draft[scale];
        const chosen = rating.colour === colour ? null : colour;
        change(
          current.id,
          { ...editor.draft, [scale]: { ...rating, colour: chosen } },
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
    onStart: () => {
      void startNew();
    },
    onHistory: () => {
      if (current) onShowHistory(current.id);
    },
    onFocus: focus.choose,
  });

  return (
    <div className={styles.view}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Gennemgang
      </h1>
      <ReviewStudentList
        list={list}
        today={page.today}
        groups={groups}
        currentId={currentId}
        onSelect={open}
      />
      {current && (
        <CurrentStudent
          student={current}
          entries={page.entries.find(
            ({ studentId }) => studentId === current.id,
          )}
          editor={editor}
          today={page.today}
          limits={page.limits}
          cursorIn={
            opening?.studentId === current.id ? opening.cursor : 'wellbeing'
          }
          staff={staff}
          focus={focus.focusOf(current.id)}
          onChooseFocus={focus.choose}
          startRefused={refused === current.id}
          onStart={() => {
            void startNew();
          }}
          onEdit={editLatest}
          onChange={(next, now) => {
            change(current.id, next, now);
          }}
          onShowHistory={() => {
            onShowHistory(current.id);
          }}
        />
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
    </div>
  );
}
