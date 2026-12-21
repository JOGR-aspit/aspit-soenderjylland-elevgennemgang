import { History } from 'lucide-react';

import type { Strip } from '../../api';
import { Button } from '../../components/Button';
import { ColourStrip } from '../../components/ColourStrip';
import { SCALES } from '../../components/scales';
import styles from './StudentStrip.module.css';

interface StudentStripProps {
  /** The student's most recent vurderinger, the one in the editor last. */
  strip: Strip;
  onShowHistory: () => void;
}

/** The current student's colours in their most recent vurderinger, a
 * strip for each scale, with the way to their full history
 * (features/overview-and-history.md, features/trivsel-and-parathed.md). */
export function StudentStrip({ strip, onShowHistory }: StudentStripProps) {
  return (
    <div className={styles.row}>
      {SCALES.map((scale) => (
        <ColourStrip
          key={scale}
          scale={scale}
          strip={strip}
          reviews="de seneste vurderinger"
        />
      ))}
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
