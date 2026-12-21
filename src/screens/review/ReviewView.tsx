import { useState, type RefObject } from 'react';

import type { ReviewList, ReviewPage, StaffMember } from '../../api';
import type { Saver } from '../../components/useSaver';
import { STARTS_LATER } from '../../text/students';
import { groupBySemester } from '../semesterGroups';
import { FocusPicker } from '../staff/FocusPicker';
import { CurrentStudent } from './CurrentStudent';
import { studentToOpen, type ReviewMemory } from './reviewPlace';
import { ReviewDateDialog } from './ReviewDateDialog';
import { ReviewStudentList } from './ReviewStudentList';
import styles from './ReviewView.module.css';
import { useCursorStart } from './useCursorStart';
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
  saver: Pick<Saver, 'save' | 'saveSoon' | 'saveOnce' | 'flush'>;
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
  const editing = useEditors({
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
  const cursor = useCursorStart(currentId, openAt, takesFocus);
  const focus = useStudentFocus(page.entries, saver);

  const index = ordered.findIndex(({ id }) => id === currentId);
  const current = ordered[index];
  const editor = current ? (editing.editors.get(current.id) ?? null) : null;

  useKeepOnLeave(
    currentId === undefined ? null : { studentId: currentId, index },
    editing.editors,
    onLeave,
  );

  function open(studentId: number | undefined) {
    if (studentId === undefined || studentId === currentId) return;
    // The student being left is saved now rather than within the second.
    void saver.flush();
    cursor.clear();
    editing.forgetRefusal();
    setCurrentId(studentId);
  }

  /** "Start ny vurdering", when it is offered: the student has no
   * vurdering dated today and the editor holds no new one. */
  async function startNew() {
    if (!current || !current.canStart || editor?.holds === 'new') return;
    // Before the editor opens, so its Trivsel text takes the cursor.
    cursor.clear();
    await editing.start(current.id);
  }

  function editLatest() {
    if (!current) return;
    cursor.clear();
    editing.edit(current.id);
  }

  useReviewShortcuts({
    onColour: (scale, colour) => {
      if (current && editor) {
        const rating = editor.draft[scale];
        const chosen = rating.colour === colour ? null : colour;
        editing.change(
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
          entries={editing.entries.find(
            ({ studentId }) => studentId === current.id,
          )}
          editor={editor}
          today={page.today}
          period={page.period}
          limits={page.limits}
          cursorIn={cursor.cursorIn(current.id)}
          staff={staff}
          focus={focus.focusOf(current.id)}
          onChooseFocus={focus.choose}
          startRefused={editing.refused === current.id}
          onStart={() => {
            void startNew();
          }}
          onEdit={editLatest}
          onChangeDate={() => {
            void editing.askToChangeDate(current.id);
          }}
          onChange={(next, now) => {
            editing.change(current.id, next, now);
          }}
          onShowHistory={() => {
            onShowHistory(current.id);
          }}
        />
      )}
      {editing.dateChange && current && editor && (
        <ReviewDateDialog
          studentId={current.id}
          heldOn={editor.heldOn}
          today={page.today}
          unsaved={editing.dateChange.unsaved}
          saveTyped={() => editing.saveTyped(current.id)}
          saveOnce={saver.saveOnce}
          onChanged={(result, date) => {
            setList(result.list);
            editing.moved(current.id, date, result.entries);
          }}
          onClose={editing.closeDateChange}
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
