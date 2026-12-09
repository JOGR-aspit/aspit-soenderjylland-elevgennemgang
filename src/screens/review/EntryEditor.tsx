import { useId } from 'react';

import type { Colour, EntryLimits } from '../../api';
import { useFocusOnChange } from '../../components/useFocusOnChange';
import { ActionPointList } from './ActionPointList';
import { ColourPicker } from './ColourPicker';
import type { Draft } from './drafts';
import styles from './EntryEditor.module.css';
import { limitText } from './reviewText';

interface EntryEditorProps {
  studentId: number;
  draft: Draft;
  limits: EntryLimits;
  /** `now` asks for the change to be saved at once instead of within the
   * second, as for a colour, which also shows in the student list. */
  onChange: (draft: Draft, now: boolean) => void;
}

/** The new entry: colour, summary and action points (DESIGN.md Entry
 * Editor). The summary has the cursor whenever another student opens. */
export function EntryEditor({
  studentId,
  draft,
  limits,
  onChange,
}: EntryEditorProps) {
  const summaryId = useId();
  const limitId = useId();
  const summaryRef = useFocusOnChange<HTMLTextAreaElement>(studentId);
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
          ref={summaryRef}
          id={summaryId}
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
        onChange={(actionPoints) => {
          onChange({ ...draft, actionPoints }, false);
        }}
      />
    </div>
  );
}
