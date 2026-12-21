import { Pencil, Plus } from 'lucide-react';
import { useId } from 'react';

import type {
  EntryLimits,
  ReviewStudent,
  StaffMember,
  StudentEntries,
} from '../../api';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { longDate } from '../../text/dates';
import { semesterTitle } from '../../text/semesters';
import { chosenStaff } from '../staff/chosenStaff';
import { FocusButton } from '../staff/FocusButton';
import styles from './CurrentStudent.module.css';
import type { Draft } from './drafts';
import { pastEntryFor, stripFor, type Editor } from './editors';
import { EntryEditor, type CursorStart } from './EntryEditor';
import { PastEntryPanel } from './PastEntryPanel';
import { StartPanel } from './StartPanel';
import { StudentStrip } from './StudentStrip';

interface CurrentStudentProps {
  student: ReviewStudent;
  /** What the core sent about the student's stored vurderinger. */
  entries: StudentEntries | undefined;
  /** The student's open editor; null shows their latest vurdering and
   * "Start ny vurdering". */
  editor: Editor | null;
  /** The date the screen was read on. */
  today: string;
  limits: EntryLimits;
  /** Where the cursor goes as the student opens: in the editor, or on
   * "Start ny vurdering" without it. */
  cursorIn: CursorStart;
  /** Every staff member, for chips and pickers. */
  staff: readonly StaffMember[];
  /** The staff with Fokus on the student, by ID. */
  focus: readonly number[];
  onChooseFocus: () => void;
  /** "Start ny vurdering" was refused, because what was typed in the
   * latest vurdering could not be saved. */
  startRefused: boolean;
  onStart: () => void;
  /** Opens the latest vurdering in the editor ("Redigér vurdering"). */
  onEdit: () => void;
  onChange: (draft: Draft, now: boolean) => void;
  onShowHistory: () => void;
}

/** The student open on the review screen: name, semester and their Fokus,
 * then two columns. On the left the colour history strips and a stored
 * vurdering; on the right the editor, or "Start ny vurdering" in its
 * place. Starting changes only the left panel's title and the right
 * panel's content (DESIGN.md Layout, review screen). */
export function CurrentStudent({
  student,
  entries,
  editor,
  today,
  limits,
  cursorIn,
  staff,
  focus,
  onChooseFocus,
  startRefused,
  onStart,
  onEdit,
  onChange,
  onShowHistory,
}: CurrentStudentProps) {
  const nameId = useId();
  const panelTitleId = useId();
  const past = pastEntryFor(entries, editor);
  return (
    <section className={styles.student} aria-labelledby={nameId}>
      <div className={styles.heading}>
        <h2 id={nameId} className={styles.name}>
          {student.name}
        </h2>
        <p className={styles.semester}>{semesterTitle(student.semester)}</p>
        <span className={styles.focus}>
          <FocusButton
            focus={chosenStaff(staff, focus)}
            onClick={onChooseFocus}
          />
          <span aria-hidden="true" className={styles.shortcut}>
            Alt+F
          </span>
        </span>
      </div>
      <div className={styles.columns}>
        {/* What came before sits above the stored vurdering, so the
            editor starts right under the name and fits at 1920 × 1080. */}
        <div className={styles.earlier}>
          <StudentStrip
            strip={stripFor(entries, editor)}
            onShowHistory={onShowHistory}
          />
          {past.beside === 'latest' ? (
            <PastEntryPanel
              title="Seneste vurdering"
              entry={past.entry}
              none="Ingen vurderinger endnu"
              staff={staff}
              action={
                past.entry && (
                  <Button
                    variant="quiet"
                    icon={<Pencil aria-hidden="true" />}
                    onClick={onEdit}
                  >
                    Redigér vurdering
                  </Button>
                )
              }
            />
          ) : (
            <PastEntryPanel
              title="Forrige vurdering"
              entry={past.entry}
              none="Ingen tidligere vurdering"
              staff={staff}
            />
          )}
        </div>
        <section aria-labelledby={panelTitleId} className={styles.newEntry}>
          {editor ? (
            <>
              <div className={styles.columnHeading}>
                <h3 id={panelTitleId} className={styles.columnTitle}>
                  {editor.heldOn === today
                    ? 'Ny vurdering'
                    : `Vurdering fra ${longDate(editor.heldOn)}`}
                </h3>
                <div className={styles.dateRow}>
                  <p className={styles.date}>{longDate(editor.heldOn)}</p>
                  {/* The latest of an earlier day is open: a new one can
                      still be started, which makes it read-only. */}
                  {editor.holds === 'latest' && student.canStart && (
                    <span className={styles.startFromEditor}>
                      <Button
                        variant="quiet"
                        icon={<Plus aria-hidden="true" />}
                        aria-keyshortcuts="Alt+N"
                        onClick={onStart}
                      >
                        Start ny vurdering
                      </Button>
                      <span aria-hidden="true" className={styles.shortcut}>
                        Alt+N
                      </span>
                    </span>
                  )}
                </div>
              </div>
              {startRefused && (
                <Notice tone="problem">
                  <p>
                    Det, du har skrevet om eleven, er ikke gemt endnu. Vælg Prøv
                    igen øverst, før du starter en ny vurdering.
                  </p>
                </Notice>
              )}
              {/* Its own inputs for each vurdering, so nothing typed in one,
                  such as the undo history, can reach another. */}
              <EntryEditor
                key={`${String(student.id)} ${editor.holds} ${editor.heldOn}`}
                draft={editor.draft}
                limits={limits}
                staff={staff}
                focus={focus}
                cursorIn={cursorIn}
                onChange={onChange}
              />
            </>
          ) : (
            <>
              <h3 id={panelTitleId} className={styles.columnTitle}>
                Ny vurdering
              </h3>
              <StartPanel
                key={student.id}
                today={today}
                autoFocus={cursorIn !== 'none'}
                onStart={onStart}
              />
            </>
          )}
        </section>
      </div>
    </section>
  );
}
