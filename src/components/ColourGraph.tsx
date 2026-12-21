import type { CSSProperties } from 'react';

import type { Period, Scale, Swatch } from '../api';
import { graphLabel, swatchLabel, type GraphSpan } from '../text/colours';
import styles from './ColourGraph.module.css';
import { graphOf, type GraphPoint, type Lane } from './graphMarks';
import { StatusSwatch } from './StatusSwatch';

interface ColourGraphProps {
  period: Period;
  /** Carries both scales; the graph shows this one. */
  scale: Scale;
  /** The vurderinger in the period, oldest first. */
  swatches: readonly Swatch[];
  /** Which vurderinger the graph shows, for its accessible name. */
  span: GraphSpan;
  /** Small on the overview, where a graph fits a row; large on the review
   * screen and in a history, with a line along each lane. */
  size: 'small' | 'large';
  /** Makes each point a button, as in a history, where it leads to the
   * vurdering. Gives the point's place in `swatches`. */
  onSelect?: (index: number) => void;
}

/** A student's colours on one scale over a period (DESIGN.md Colour
 * Graph): each vurdering a point at its date, higher for a better colour,
 * joined by a step line, with a dotted line from the latest to the period's
 * end. Screen readers hear the points as a list; the lines are hidden from
 * them. */
export function ColourGraph({
  period,
  scale,
  swatches,
  span,
  size,
  onSelect,
}: ColourGraphProps) {
  const { points, steps, tail } = graphOf(period, swatches, scale);
  return (
    <div className={[styles.graph, styles[size]].filter(Boolean).join(' ')}>
      {size === 'large' && <div aria-hidden="true" className={styles.lanes} />}
      <div className={styles.track}>
        <svg aria-hidden="true" className={styles.lines}>
          {steps.map((step, index) => (
            <line
              key={index}
              x1={across(step.x1)}
              y1={down(step.lane1)}
              x2={across(step.x2)}
              y2={down(step.lane2)}
              className={styles.step}
            />
          ))}
          {tail && (
            <line
              x1={across(tail.x1)}
              y1={down(tail.lane)}
              x2={across(tail.x2)}
              y2={down(tail.lane)}
              className={styles.tail}
            />
          )}
        </svg>
        <ul aria-label={graphLabel(scale, span)} className={styles.points}>
          {points.map((point, index) => {
            const name = swatchLabel(scale, point.colour, point.heldOn);
            return (
              <li key={index}>
                {onSelect && (
                  <button
                    type="button"
                    aria-label={name}
                    title={name}
                    className={styles.choice}
                    style={hitArea(points, index)}
                    onClick={() => {
                      onSelect(index);
                    }}
                  />
                )}
                <span
                  className={styles.point}
                  style={{ '--x': point.x, '--lane': point.lane } as Places}
                >
                  <StatusSwatch
                    colour={point.colour}
                    label={onSelect ? undefined : name}
                    size={size === 'small' ? 'point' : 'pointLarge'}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** The custom properties the stylesheet places marks by. */
type Places = CSSProperties & Record<`--${string}`, number>;

function across(x: number): string {
  return `${String(x * 100)}%`;
}

function down(lane: Lane): string {
  return `${String(lane * 50)}%`;
}

/** A point's button reaches halfway to the points beside it, and at most
 * 22 px to each side, so a click chooses the nearest vurdering. */
function hitArea(points: readonly GraphPoint[], index: number): Places {
  const x = points[index]?.x ?? 0;
  const before = points[index - 1];
  const after = points[index + 1];
  return {
    '--x': x,
    '--before': before ? (before.x + x) / 2 : -1,
    '--after': after ? (x + after.x) / 2 : 2,
  };
}
