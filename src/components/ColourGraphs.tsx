import type { Period, Swatch } from '../api';
import { SCALE_NAMES, type GraphSpan } from '../text/colours';
import { ColourGraph } from './ColourGraph';
import { ColourGraphAxis } from './ColourGraphAxis';
import styles from './ColourGraphs.module.css';
import { SCALES } from './scales';

interface ColourGraphsProps {
  period: Period;
  /** The vurderinger in the period, oldest first, with both scales. */
  swatches: readonly Swatch[];
  /** Which vurderinger the graphs show, for their accessible names. */
  span: GraphSpan;
  /** The axis ends "i dag"; otherwise on the period's last day. */
  endsToday: boolean;
  /** Makes each point a button that leads to its vurdering. Gives the
   * point's place in `swatches`. */
  onSelect?: (index: number) => void;
}

/** A student's Trivsel graph above their Parathed graph, each after its
 * scale's name, over one time axis (DESIGN.md Colour Graph), as the review
 * screen and a history show them. */
export function ColourGraphs({
  period,
  swatches,
  span,
  endsToday,
  onSelect,
}: ColourGraphsProps) {
  return (
    <div className={styles.graphs}>
      <div className={styles.scales}>
        {SCALES.map((scale) => (
          <div key={scale} className={styles.row}>
            <span aria-hidden="true" className={styles.scale}>
              {SCALE_NAMES[scale]}
            </span>
            <ColourGraph
              period={period}
              scale={scale}
              swatches={swatches}
              span={span}
              size="large"
              onSelect={onSelect}
            />
          </div>
        ))}
      </div>
      <div className={styles.row}>
        <span />
        <ColourGraphAxis period={period} endsToday={endsToday} size="large" />
      </div>
    </div>
  );
}
