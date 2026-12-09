// Danish names for a student's colour, wherever a colour is shown.

import type { Colour } from '../api';
import { longDate } from './dates';

export const COLOUR_NAMES: Record<Colour, string> = {
  green: 'Grøn',
  yellow: 'Gul',
  red: 'Rød',
};

/** The accessible name of a status swatch: the colour and the date of the
 * review it is from (DESIGN.md Accessibility of Colour). */
export function swatchLabel(colour: Colour | null, heldOn: string): string {
  const name = colour ? COLOUR_NAMES[colour] : 'Ingen farve';
  return `${name}, ${longDate(heldOn)}`;
}
