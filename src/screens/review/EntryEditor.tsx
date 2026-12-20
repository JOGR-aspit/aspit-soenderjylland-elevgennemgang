import type { EntryLimits, StaffMember } from '../../api';
import { SCALES } from '../../components/scales';
import { ActionPointList } from './ActionPointList';
import type { Draft } from './drafts';
import styles from './EntryEditor.module.css';
import { RatingEditor } from './RatingEditor';

/** Where the cursor is when a student opens: the Trivsel text, the first
 * action point for a student opened to correct their action points, or
 * nowhere when focus stays where the shell put it. */
export type CursorStart = 'wellbeing' | 'actionPoints' | 'none';

interface EntryEditorProps {
  draft: Draft;
  limits: EntryLimits;
  /** Every staff member, for the action points' responsible staff. */
  staff: readonly StaffMember[];
  /** The student's Fokus, whom an action point's picker lists first. */
  focus: readonly number[];
  cursorIn: CursorStart;
  /** `now` asks for the change to be saved at once instead of within the
   * second, as for a colour, which also shows in the student list. */
  onChange: (draft: Draft, now: boolean) => void;
}

/** The new entry: Trivsel and Parathed, each with a colour and a text, then
 * the action points (DESIGN.md Entry Editor). The editor is made anew for
 * each student, and the field `cursorIn` names gets the cursor as it
 * opens. */
export function EntryEditor({
  draft,
  limits,
  staff,
  focus,
  cursorIn,
  onChange,
}: EntryEditorProps) {
  return (
    <div className={styles.editor}>
      {SCALES.map((scale) => (
        <RatingEditor
          key={scale}
          scale={scale}
          rating={draft[scale]}
          maxChars={limits.textMaxChars}
          autoFocus={scale === 'wellbeing' && cursorIn === 'wellbeing'}
          onChange={(rating, now) => {
            onChange({ ...draft, [scale]: rating }, now);
          }}
        />
      ))}
      <ActionPointList
        fields={draft.actionPoints}
        maxChars={limits.actionPointMaxChars}
        staff={staff}
        focus={focus}
        autoFocusFirst={cursorIn === 'actionPoints'}
        onChange={(actionPoints) => {
          onChange({ ...draft, actionPoints }, false);
        }}
      />
    </div>
  );
}
