import { useId } from 'react';

import type { Rating, Scale } from '../../api';
import { SCALE_NAMES } from '../../text/colours';
import { ColourPicker } from './ColourPicker';
import styles from './EntryEditor.module.css';
import { shortLimitText } from './reviewText';

interface RatingEditorProps {
  scale: Scale;
  rating: Rating;
  maxChars: number;
  /** The text gets the cursor as the editor opens. */
  autoFocus: boolean;
  /** `now` asks for the change to be saved at once instead of within the
   * second, as for a colour, which also shows in the student list. */
  onChange: (rating: Rating, now: boolean) => void;
}

/** One scale of the new entry: its colour, and its text under the colours
 * (features/trivsel-and-parathed.md). Like an action point, the text has a
 * hint instead of a label of its own, because the scale's name heads both,
 * and the space under the name holds the limit note when the text is full.
 * Both scales then fit above the action points on the projector. */
export function RatingEditor({
  scale,
  rating,
  maxChars,
  autoFocus,
  onChange,
}: RatingEditorProps) {
  const limitId = useId();
  const name = SCALE_NAMES[scale].toLowerCase();
  const full = rating.text.length >= maxChars;
  return (
    <div className={styles.rating}>
      <ColourPicker
        scale={scale}
        colour={rating.colour}
        onChange={(colour) => {
          onChange({ ...rating, colour }, true);
        }}
      />
      <span id={limitId} className={styles.textLimit}>
        {full && shortLimitText(maxChars)}
      </span>
      <textarea
        aria-label={`Opsummering af ${name}`}
        placeholder={`Skriv om elevens ${name}`}
        autoFocus={autoFocus}
        rows={3}
        maxLength={maxChars}
        aria-describedby={full ? limitId : undefined}
        value={rating.text}
        className={styles.text}
        onChange={(event) => {
          onChange({ ...rating, text: event.target.value }, false);
        }}
      />
    </div>
  );
}
