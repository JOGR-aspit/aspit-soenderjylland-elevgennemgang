import { useId } from 'react';

import type { Colour, Scale } from '../../api';
import { StatusSwatch } from '../../components/StatusSwatch';
import { COLOUR_NAMES, SCALE_NAMES } from '../../text/colours';
import styles from './ColourPicker.module.css';
import { COLOUR_DIGITS } from './useReviewShortcuts';

const COLOURS: readonly Colour[] = ['green', 'yellow', 'red'];

interface ColourPickerProps {
  scale: Scale;
  colour: Colour | null;
  /** null clears the colour. */
  onChange: (colour: Colour | null) => void;
}

/** Grøn, Gul and Rød on one scale as large swatches, after the scale's name
 * (DESIGN.md Colour Picker). Native radio buttons, so arrow keys move
 * between them; choosing the colour that is already chosen clears it, as
 * its shortcut does. */
export function ColourPicker({ scale, colour, onChange }: ColourPickerProps) {
  const name = useId();
  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{SCALE_NAMES[scale]}</legend>
      <div className={styles.options}>
        {COLOURS.map((option) => {
          const shortcut = `Alt+${String(COLOUR_DIGITS[scale][option])}`;
          return (
            <label key={option} className={styles.option}>
              <input
                type="radio"
                name={name}
                value={option}
                checked={colour === option}
                aria-keyshortcuts={shortcut}
                className={styles.input}
                onChange={() => {
                  onChange(option);
                }}
                onClick={() => {
                  if (colour === option) onChange(null);
                }}
              />
              <StatusSwatch colour={option} size="large" />
              <span className={styles.name}>{COLOUR_NAMES[option]}</span>
              <span aria-hidden="true" className={styles.shortcut}>
                {shortcut}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
