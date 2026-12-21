// Where the marks of a colour graph go (features/colour-graph.md, Drawing a
// graph): across, a share of the period from 0 at its start to 1 at its
// end; down, a lane for each colour. The period and the vurderinger in it
// come from the core; this only places them.

import type { Colour, Period, Scale, Swatch } from '../api';

/** 0 is the top lane, Grøn; 1 the middle, Gul; 2 the bottom, Rød. */
export type Lane = 0 | 1 | 2;

const LANES: Record<Colour, Lane> = { green: 0, yellow: 1, red: 2 };

/** The lane of a graph with no colour on it. */
const MIDDLE: Lane = 1;

export interface GraphPoint {
  heldOn: string;
  colour: Colour | null;
  /** From 0 at the period's start to 1 at its end. */
  x: number;
  lane: Lane;
}

/** A straight piece of the step line, level or up or down. */
export interface Segment {
  x1: number;
  lane1: Lane;
  x2: number;
  lane2: Lane;
}

/** The dotted line from the latest point to the period's end. */
export interface Tail {
  x1: number;
  x2: number;
  lane: Lane;
}

export interface Graph {
  /** In date order, so a later point is drawn on top. */
  points: GraphPoint[];
  steps: Segment[];
  tail: Tail | null;
}

/** The days since 1 January 1970 of a date from the core (YYYY-MM-DD),
 * counted in UTC so no time zone or summer time moves it. */
function dayNumber(isoDate: string): number {
  const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/** The share of the period before `isoDate`. */
function placeIn(period: Period, isoDate: string): number {
  const start = dayNumber(period.start);
  const days = Math.max(1, dayNumber(period.end) - start);
  return (dayNumber(isoDate) - start) / days;
}

/** The marks of one scale's graph for `swatches`, the vurderinger in the
 * period, oldest first. A vurdering without a colour sits on the line at
 * the colour before it; before the first colour, on that colour's lane; in
 * a graph without colours, on the middle lane. The step line starts at the
 * first colour, and the dotted line runs from the latest point to the end. */
export function graphOf(
  period: Period,
  swatches: readonly Swatch[],
  scale: Scale,
): Graph {
  const colours = swatches.map(({ colours }) => colours[scale]);
  const first = colours.findIndex((colour) => colour !== null);
  let lane = first === -1 ? MIDDLE : laneOf(colours[first] ?? null);
  const points = swatches.map(({ heldOn }, index): GraphPoint => {
    const colour = colours[index] ?? null;
    if (colour) lane = LANES[colour];
    return { heldOn, colour, x: placeIn(period, heldOn), lane };
  });
  if (first === -1) return { points, steps: [], tail: null };

  const steps = points.slice(first).flatMap((point, index, line) => {
    const next = line[index + 1];
    if (!next) return [];
    const level: Segment = {
      x1: point.x,
      lane1: point.lane,
      x2: next.x,
      lane2: point.lane,
    };
    const upOrDown: Segment = { ...level, x1: next.x, lane2: next.lane };
    return [
      ...(next.x > point.x ? [level] : []),
      ...(next.lane === point.lane ? [] : [upOrDown]),
    ];
  });
  const latest = points.at(-1);
  const tail =
    latest && latest.x < 1 ? { x1: latest.x, x2: 1, lane: latest.lane } : null;
  return { points, steps, tail };
}

function laneOf(colour: Colour | null): Lane {
  return colour ? LANES[colour] : MIDDLE;
}

/** How far apart labels on the axis must start, in rem. */
const LABEL_SPACING = 4;

/** The room a label takes from its start, with a gap after it, in rem: the
 * widest label is a year, about 2.6 rem in `body-sm`. */
const LABEL_ROOM = 3;

export interface AxisLabel {
  /** YYYY-MM-DD: the first day of the month labelled. */
  date: string;
  /** From 0 at the period's start to 1 at its end. */
  x: number;
}

/** The months to label on an axis `width` rem wide whose end label takes
 * `endWidth` rem at its right end: every month if they are at least
 * `LABEL_SPACING` apart, otherwise the first month of each quarter, or
 * only the Januaries if quarters are closer too. A label that would reach
 * the end label is left out. */
export function axisLabels(
  period: Period,
  width: number,
  endWidth: number,
): AxisLabel[] {
  const months = monthStarts(period);
  const quarters = months.filter(({ month }) => month % 3 === 1);
  const januaries = months.filter(({ month }) => month === 1);
  const fits = (labels: readonly AxisLabel[]) =>
    labels.every(
      (label, index) =>
        index === 0 ||
        (label.x - (labels[index - 1]?.x ?? 0)) * width >= LABEL_SPACING,
    );
  const shown = [months, quarters].find(fits) ?? januaries;
  return shown
    .filter(({ x }) => x * width + LABEL_ROOM <= width - endWidth)
    .map(({ date, x }) => ({ date, x }));
}

/** The first day of each month in the period. */
function monthStarts(period: Period) {
  const [startYear = 0, startMonth = 1, startDay = 1] = period.start
    .split('-')
    .map(Number);
  const starts: (AxisLabel & { month: number })[] = [];
  // The months are counted from January of year 0.
  let count = startYear * 12 + startMonth - 1 + (startDay > 1 ? 1 : 0);
  for (;;) {
    const year = Math.floor(count / 12);
    const month = (count % 12) + 1;
    const date = `${String(year)}-${String(month).padStart(2, '0')}-01`;
    if (date > period.end) return starts;
    starts.push({ date, x: placeIn(period, date), month });
    count += 1;
  }
}
