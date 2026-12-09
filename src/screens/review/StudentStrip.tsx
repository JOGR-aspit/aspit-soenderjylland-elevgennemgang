import { History } from 'lucide-react';

import type { Strip } from '../../api';
import { Button } from '../../components/Button';
import { ColourStrip } from '../../components/ColourStrip';
import styles from './StudentStrip.module.css';

interface StudentStripProps {
  /** The most recent reviews, this one last. */
  strip: Strip;
  onShowHistory: () => void;
}

/** The current student's colours in the most recent reviews, with the way
 * to their full history (features/overview-and-history.md). */
export function StudentStrip({ strip, onShowHistory }: StudentStripProps) {
  return (
    <div className={styles.row}>
      <ColourStrip strip={strip} label="Farver i de seneste gennemgange" />
      <span className={styles.history}>
        <Button
          variant="quiet"
          icon={<History aria-hidden="true" />}
          aria-keyshortcuts="Alt+H"
          onClick={onShowHistory}
        >
          Se historik
        </Button>
        <span aria-hidden="true" className={styles.shortcut}>
          Alt+H
        </span>
      </span>
    </div>
  );
}
