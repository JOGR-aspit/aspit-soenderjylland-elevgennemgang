import { History } from 'lucide-react';

import type { Period, Swatch } from '../../api';
import { Button } from '../../components/Button';
import { ColourGraphs } from '../../components/ColourGraphs';
import styles from './StudentGraphs.module.css';

interface StudentGraphsProps {
  period: Period;
  /** The student's vurderinger in the period, the one in the editor
   * among them. */
  swatches: readonly Swatch[];
  onShowHistory: () => void;
}

/** The current student's colours in the last 12 months, a graph for each
 * scale over one axis, with the way to their full history
 * (features/colour-graph.md). */
export function StudentGraphs({
  period,
  swatches,
  onShowHistory,
}: StudentGraphsProps) {
  return (
    <div className={styles.graphs}>
      <ColourGraphs
        period={period}
        swatches={swatches}
        span="lastYear"
        endsToday
      />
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
