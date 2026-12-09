import type { Strip } from '../api';
import { swatchLabel } from '../text/colours';
import styles from './ColourStrip.module.css';
import { StatusSwatch } from './StatusSwatch';

interface ColourStripProps {
  strip: Strip;
  /** The accessible name of the strip as a list. */
  label: string;
  /** Makes each swatch a button, as in a history, where it leads to the
   * review's entry. Gives the swatch's place in the strip. */
  onSelect?: (index: number) => void;
}

/** A student's swatches, oldest left (DESIGN.md Colour History Strip). A
 * review the student was not in leaves a blank place, so strips line up. */
export function ColourStrip({ strip, label, onSelect }: ColourStripProps) {
  return (
    <ul aria-label={label} className={styles.strip}>
      {strip.map((swatch, index) => {
        if (!swatch) {
          return <li key={index} aria-hidden="true" className={styles.blank} />;
        }
        const name = swatchLabel(swatch.colour, swatch.heldOn);
        return (
          <li key={index} className={styles.place}>
            {onSelect ? (
              <button
                type="button"
                aria-label={name}
                title={name}
                className={styles.choice}
                onClick={() => {
                  onSelect(index);
                }}
              >
                <StatusSwatch colour={swatch.colour} />
              </button>
            ) : (
              <StatusSwatch colour={swatch.colour} label={name} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
