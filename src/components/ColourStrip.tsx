import type { Scale, Strip } from '../api';
import { SCALE_NAMES, stripLabel, swatchLabel } from '../text/colours';
import styles from './ColourStrip.module.css';
import { StatusSwatch } from './StatusSwatch';

interface ColourStripProps {
  /** Carries both scales; the strip shows this one. */
  scale: Scale;
  strip: Strip;
  /** Which vurderinger the strip covers, for its accessible name, for
   * example "de seneste vurderinger". */
  reviews: string;
  /** Makes each swatch a button, as in a history, where it leads to the
   * vurdering. Gives the swatch's place in the strip. */
  onSelect?: (index: number) => void;
}

/** A student's swatches on one scale, oldest left, after the scale's name
 * (DESIGN.md Colour History Strip). A blank place comes first for a student
 * with fewer vurderinger than places, so strips line up. */
export function ColourStrip({
  scale,
  strip,
  reviews,
  onSelect,
}: ColourStripProps) {
  return (
    <div className={styles.labelled}>
      <span aria-hidden="true" className={styles.scale}>
        {SCALE_NAMES[scale]}
      </span>
      <ul aria-label={stripLabel(scale, reviews)} className={styles.strip}>
        {strip.map((swatch, index) => {
          if (!swatch) {
            return (
              <li key={index} aria-hidden="true" className={styles.blank} />
            );
          }
          const colour = swatch.colours[scale];
          const name = swatchLabel(scale, colour, swatch.heldOn);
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
                  <StatusSwatch colour={colour} />
                </button>
              ) : (
                <StatusSwatch colour={colour} label={name} />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
