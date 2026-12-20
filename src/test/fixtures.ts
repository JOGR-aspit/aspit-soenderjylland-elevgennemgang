// Data the interface tests build their fake core answers from.

import type { ActionPoint, Colour, Colours, Entry, Rating } from '../api';

/** A student without a colour on either scale. */
export const NO_COLOURS: Colours = { wellbeing: null, readiness: null };

export function colours(
  wellbeing: Colour | null,
  readiness: Colour | null = null,
): Colours {
  return { wellbeing, readiness };
}

export function rating(colour: Colour | null, text = ''): Rating {
  return { colour, text };
}

/** An action point with the staff responsible for it. */
export function point(text: string, staff: number[] = []): ActionPoint {
  return { text, staff };
}

/** An entry with a Trivsel colour and text and, if given, a Parathed
 * rating, as most tests need. */
export function entry(
  colour: Colour | null,
  text: string,
  actionPoints: string[] = [],
  readiness: Rating = rating(null),
): Entry {
  return {
    wellbeing: rating(colour, text),
    readiness,
    actionPoints: actionPoints.map((text) => ({ text, staff: [] })),
  };
}
