import type { Colour } from '../api';
import styles from './StatusSwatch.module.css';

interface StatusSwatchProps {
  colour: Colour | null;
  /** The status and date in Danish, as its accessible name and tooltip.
   * Leave it out when the swatch sits in a control that names it. */
  label?: string;
  /** A strip's or a list's swatch, the colour picker's, or a colour
   * graph's point on the overview or on the other screens. */
  size?: 'small' | 'large' | 'point' | 'pointLarge';
}

/** A student's colour as a filled circle, or an empty ring for no colour
 * (DESIGN.md Status Swatch). It carries no text. */
export function StatusSwatch({
  colour,
  label,
  size = 'small',
}: StatusSwatchProps) {
  const className = [styles.swatch, styles[size], styles[colour ?? 'empty']]
    .filter(Boolean)
    .join(' ');
  return label ? (
    <span role="img" aria-label={label} title={label} className={className} />
  ) : (
    <span aria-hidden="true" className={className} />
  );
}
