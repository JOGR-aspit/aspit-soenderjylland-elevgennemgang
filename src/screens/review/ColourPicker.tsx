import { useId } from 'react';

import type { Colour } from '../../api';
import { StatusSwatch } from '../../components/StatusSwatch';
import styles from './ColourPicker.module.css';
import { COLOUR_NAMES } from '../../text/colours';

const OPTIONS: readonly { colour: Colour; shortcut: string }[] = [
  { colour: 'green', shortcut: 'Alt+1' },
  { colour: 'yellow', shortcut: 'Alt+2' },
  { colour: 'red', shortcut: 'Alt+3' },
];

interface ColourPickerProps {
  colour: Colour | null;
  /** null clears the colour. */
  onChange: (colour: Colour | null) => void;
}

/** Grøn, Gul and Rød as large swatches (DESIGN.md Colour Picker). Native
 * radio buttons, so arrow keys move between them; choosing the colour that
 * is already chosen clears it, as its shortcut does. */
export function ColourPicker({ colour, onChange }: ColourPickerProps) {
  const name = useId();
  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>Farve</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <label key={option.colour} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option.colour}
              checked={colour === option.colour}
              aria-keyshortcuts={option.shortcut}
              className={styles.input}
              onChange={() => {
                onChange(option.colour);
              }}
              onClick={() => {
                if (colour === option.colour) onChange(null);
              }}
            />
            <StatusSwatch colour={option.colour} size="large" />
            <span className={styles.name}>{COLOUR_NAMES[option.colour]}</span>
            <span aria-hidden="true" className={styles.shortcut}>
              {option.shortcut}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
