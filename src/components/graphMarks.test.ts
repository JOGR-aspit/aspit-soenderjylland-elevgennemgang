import { describe, expect, it } from 'vitest';

import type { Colour, Period, Swatch } from '../api';
import { axisLabels, graphOf } from './graphMarks';

/** 2026 without its last day: 364 days, so 2 July is halfway. */
const YEAR: Period = { start: '2026-01-01', end: '2026-12-31' };

/** A vurdering with a Trivsel colour and none on Parathed. */
function swatch(heldOn: string, wellbeing: Colour | null): Swatch {
  return { heldOn, colours: { wellbeing, readiness: null } };
}

function lanes(swatches: Swatch[]) {
  return graphOf(YEAR, swatches, 'wellbeing').points.map(({ lane }) => lane);
}

describe('a colour graph', () => {
  it('places each point at its date, in proportion to the days', () => {
    const { points } = graphOf(
      YEAR,
      [
        swatch('2026-01-01', 'green'),
        swatch('2026-07-02', 'green'),
        swatch('2026-12-31', 'green'),
      ],
      'wellbeing',
    );

    expect(points.map(({ x }) => x)).toEqual([0, 0.5, 1]);
  });

  it('puts Grøn on the top lane, Gul in the middle and Rød at the bottom', () => {
    expect(
      lanes([
        swatch('2026-02-01', 'red'),
        swatch('2026-03-01', 'green'),
        swatch('2026-04-01', 'yellow'),
      ]),
    ).toEqual([2, 0, 1]);
  });

  it('draws the scale it is given', () => {
    const both: Swatch = {
      heldOn: '2026-02-01',
      colours: { wellbeing: 'green', readiness: 'red' },
    };

    expect(graphOf(YEAR, [both], 'readiness').points[0]).toMatchObject({
      colour: 'red',
      lane: 2,
    });
  });

  it('holds each colour until the next vurdering, then goes up or down', () => {
    const { points, steps } = graphOf(
      YEAR,
      [swatch('2026-01-01', 'green'), swatch('2026-07-02', 'red')],
      'wellbeing',
    );

    expect(points.map(({ lane }) => lane)).toEqual([0, 2]);
    expect(steps).toEqual([
      { x1: 0, lane1: 0, x2: 0.5, lane2: 0 },
      { x1: 0.5, lane1: 0, x2: 0.5, lane2: 2 },
    ]);
  });

  it('puts a vurdering without a colour on the line, which keeps the colour before it', () => {
    const { points, steps } = graphOf(
      YEAR,
      [
        swatch('2026-01-01', 'yellow'),
        swatch('2026-07-02', null),
        swatch('2026-12-31', 'red'),
      ],
      'wellbeing',
    );

    expect(points.map(({ lane }) => lane)).toEqual([1, 1, 2]);
    expect(steps).toEqual([
      { x1: 0, lane1: 1, x2: 0.5, lane2: 1 },
      { x1: 0.5, lane1: 1, x2: 1, lane2: 1 },
      { x1: 1, lane1: 1, x2: 1, lane2: 2 },
    ]);
  });

  it('puts one without a colour before the first colour on that colour’s lane, and starts the line at the colour', () => {
    const { points, steps } = graphOf(
      YEAR,
      [
        swatch('2026-01-01', null),
        swatch('2026-07-02', 'red'),
        swatch('2026-12-31', 'red'),
      ],
      'wellbeing',
    );

    expect(points.map(({ lane }) => lane)).toEqual([2, 2, 2]);
    expect(steps).toEqual([{ x1: 0.5, lane1: 2, x2: 1, lane2: 2 }]);
  });

  it('has no line without any colour, and puts the empty swatches on the middle lane', () => {
    const graph = graphOf(
      YEAR,
      [swatch('2026-01-01', null), swatch('2026-07-02', null)],
      'wellbeing',
    );

    expect(graph.points.map(({ lane }) => lane)).toEqual([1, 1]);
    expect(graph.steps).toEqual([]);
    expect(graph.tail).toBeNull();
  });

  it('runs a dotted line from the latest point, at its height, to the end', () => {
    const { tail } = graphOf(
      YEAR,
      [swatch('2026-01-01', 'green'), swatch('2026-07-02', 'yellow')],
      'wellbeing',
    );

    expect(tail).toEqual({ x1: 0.5, x2: 1, lane: 1 });
  });

  it('runs the dotted line from a latest vurdering without a colour, on the line', () => {
    const { steps, tail } = graphOf(
      YEAR,
      [swatch('2026-01-01', 'red'), swatch('2026-07-02', null)],
      'wellbeing',
    );

    expect(steps).toEqual([{ x1: 0, lane1: 2, x2: 0.5, lane2: 2 }]);
    expect(tail).toEqual({ x1: 0.5, x2: 1, lane: 2 });
  });

  it('has no dotted line when the latest point is on the end', () => {
    const { tail } = graphOf(
      YEAR,
      [swatch('2026-07-02', 'green'), swatch('2026-12-31', 'green')],
      'wellbeing',
    );

    expect(tail).toBeNull();
  });

  it('gives two vurderinger on one date a point each, joined straight up or down', () => {
    const { points, steps } = graphOf(
      YEAR,
      [swatch('2026-07-02', 'green'), swatch('2026-07-02', 'red')],
      'wellbeing',
    );

    expect(points.map(({ x, lane }) => [x, lane])).toEqual([
      [0.5, 0],
      [0.5, 2],
    ]);
    expect(steps).toEqual([{ x1: 0.5, lane1: 0, x2: 0.5, lane2: 2 }]);
  });

  it('is empty without vurderinger', () => {
    expect(graphOf(YEAR, [], 'wellbeing')).toEqual({
      points: [],
      steps: [],
      tail: null,
    });
  });
});

describe('the axis of a colour graph', () => {
  /** The year up to 21 December 2026, as the overview shows it. */
  const LAST_YEAR: Period = { start: '2025-12-21', end: '2026-12-21' };

  function dates(period: Period, width: number, end = 2) {
    return axisLabels(period, width, end).map(({ date }) => date);
  }

  it('labels every month when they are at least 4 rem apart', () => {
    expect(dates(LAST_YEAR, 100)).toEqual([
      '2026-01-01',
      '2026-02-01',
      '2026-03-01',
      '2026-04-01',
      '2026-05-01',
      '2026-06-01',
      '2026-07-01',
      '2026-08-01',
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
    ]);
  });

  it('places each label at the first day of its month', () => {
    const [january] = axisLabels(LAST_YEAR, 100, 2);

    expect(january?.x).toBeCloseTo(11 / 365);
  });

  it('labels the first month of each quarter when the months do not all fit', () => {
    expect(dates(LAST_YEAR, 30)).toEqual([
      '2026-01-01',
      '2026-04-01',
      '2026-07-01',
      '2026-10-01',
    ]);
  });

  it('labels only the Januaries when quarters are closer than 4 rem', () => {
    const years: Period = { start: '2021-06-15', end: '2026-12-21' };

    expect(dates(years, 30)).toEqual([
      '2022-01-01',
      '2023-01-01',
      '2024-01-01',
      '2025-01-01',
      '2026-01-01',
    ]);
  });

  it('leaves out a label that would overlap the end label', () => {
    // October starts at 23.3 rem and needs 3 rem; "i dag" starts at 26.
    expect(dates(LAST_YEAR, 30, 4)).toEqual([
      '2026-01-01',
      '2026-04-01',
      '2026-07-01',
    ]);
  });

  it('labels a month that starts on the first day of the period', () => {
    const fromMarch: Period = { start: '2026-03-01', end: '2027-03-01' };

    expect(dates(fromMarch, 30)[0]).toBe('2026-04-01');
    expect(dates(fromMarch, 100)[0]).toBe('2026-03-01');
  });

  it('has no labels without room', () => {
    expect(dates(LAST_YEAR, 0, 0)).toEqual([]);
  });
});
