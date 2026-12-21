import { describe, expect, it } from 'vitest';

import { countText, pointCountText } from './actionPointText';

const withPoints = (...counts: number[]) =>
  counts.map((count) => ({
    actionPoints: Array.from({ length: count }, () => ({
      text: 'x',
      staff: [],
    })),
  }));

describe('the action point list text', () => {
  it('counts the action points and the students they belong to', () => {
    expect(countText(withPoints(1))).toBe('1 handling for 1 elev');
    expect(countText(withPoints(2))).toBe('2 handlinger for 1 elev');
    expect(countText(withPoints(3, 1, 2))).toBe('6 handlinger for 3 elever');
  });

  it('counts the action points of a staff member', () => {
    expect(pointCountText(1)).toBe('1 handling');
    expect(pointCountText(3)).toBe('3 handlinger');
  });
});
