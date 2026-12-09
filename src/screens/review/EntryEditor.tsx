import { useId } from 'react';

import type { Colour, EntryLimits } from '../../api';
import { ActionPointList } from './ActionPointList';
import { ColourPicker } from './ColourPicker';
import type { Draft } from './drafts';
import styles from './EntryEditor.module.css';
import { limitText } from './reviewText';

/** Where the cursor is when a student opens: the summary, or the first
 * action point for a student opened to correct their action points. */
export type CursorStart = 'summary' | 'actionPoints';

interface EntryEditorProps {
  draft: Draft;
  limits: EntryLimits;
  cursorIn: CursorStart;
  /** `now` asks for the change to be saved at once instead of within the
   * second, as for a colour, which also shows in the student list. */
  onChange: (draft: Draft, now: boolean) => void;
}

/** The new entry: colour, summary and action points (DESIGN.md Entry
 * Editor). The editor is made anew for each student, and the field
 * `cursorIn` names gets the cursor as it opens. */
export function EntryEditor({
  draft,
  limits,
  cursorIn,
  onChange,
}: EntryEditorProps) {
  const summaryId = useId();
  const limitId = useId();
  const summaryFull = draft.summary.length >= limits.summaryMaxChars;

  return (
    <div className={styles.editor}>
      <ColourPicker
        colour={draft.colour}
        onChange={(colour: Colour | null) => {
          onChange({ ...draft, colour }, true);
        }}
      />
      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label htmlFor={summaryId} className={styles.label}>
            Opsummering
          </label>
          {summaryFull && (
            <span id={limitId} className={styles.limit}>
              {limitText(limits.summaryMaxChars, 'Opsummeringen')}
            </span>
          )}
        </div>
        <textarea
          id={summaryId}
          autoFocus={cursorIn === 'summary'}
          rows={6}
          maxLength={limits.summaryMaxChars}
          aria-describedby={summaryFull ? limitId : undefined}
          value={draft.summary}
          className={styles.summary}
          onChange={(event) => {
            onChange({ ...draft, summary: event.target.value }, false);
          }}
        />
      </div>
      <ActionPointList
        fields={draft.actionPoints}
        maxChars={limits.actionPointMaxChars}
        autoFocusFirst={cursorIn === 'actionPoints'}
        onChange={(actionPoints) => {
          onChange({ ...draft, actionPoints }, false);
        }}
      />
    </div>
  );
}
