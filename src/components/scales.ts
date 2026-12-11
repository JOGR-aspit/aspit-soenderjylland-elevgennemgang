// The two scales a student is rated on (features/trivsel-and-parathed.md),
// for everything that shows both.

import type { ByScale, Colour, Colours, Scale } from '../api';

/** In the order every screen shows them: Trivsel first. */
export const SCALES: readonly Scale[] = ['wellbeing', 'readiness'];

/** The colour of each rating, as a strip or a list shows them. */
export function coloursOf(
  ratings: ByScale<{ colour: Colour | null }> | null,
): Colours {
  return {
    wellbeing: ratings?.wellbeing.colour ?? null,
    readiness: ratings?.readiness.colour ?? null,
  };
}
