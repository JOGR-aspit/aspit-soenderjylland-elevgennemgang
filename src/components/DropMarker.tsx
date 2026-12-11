import { ArrowDown } from 'lucide-react';

import type { ColourDrop, Scale } from '../api';
import { dropText } from '../text/colours';
import styles from './DropMarker.module.css';

interface DropMarkerProps {
  scale: Scale;
  dropped: ColourDrop;
}

/** "Faldet" next to a student whose colour on a scale got worse (DESIGN.md
 * Drop Marker). The tooltip and the screen reader say on which scale and
 * what changed. It uses no status colour, so it never looks like a
 * status. */
export function DropMarker({ scale, dropped }: DropMarkerProps) {
  const text = dropText(scale, dropped);
  return (
    <span className={styles.marker} title={text}>
      <ArrowDown aria-hidden="true" className={styles.icon} />
      <span aria-hidden="true">Faldet</span>
      <span className={styles.spoken}>{text}</span>
    </span>
  );
}
