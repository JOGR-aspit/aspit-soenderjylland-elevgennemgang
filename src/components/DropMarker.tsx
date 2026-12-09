import { ArrowDown } from 'lucide-react';

import type { ColourDrop } from '../api';
import { dropText } from '../text/colours';
import styles from './DropMarker.module.css';

/** "Faldet" next to a student whose colour got worse (DESIGN.md Drop
 * Marker). The tooltip and the screen reader say what changed. It uses no
 * status colour, so it never looks like a status. */
export function DropMarker({ dropped }: { dropped: ColourDrop }) {
  const text = dropText(dropped);
  return (
    <span className={styles.marker} title={text}>
      <ArrowDown aria-hidden="true" className={styles.icon} />
      <span aria-hidden="true">Faldet</span>
      <span className={styles.spoken}>{text}</span>
    </span>
  );
}
