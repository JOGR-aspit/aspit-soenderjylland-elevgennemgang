// Danish names for the scales and a student's colours, wherever a colour is
// shown (features/trivsel-and-parathed.md).

import type { Colour, ColourDrop, Scale } from '../api';
import { longDate, shortDate } from './dates';

export const COLOUR_NAMES: Record<Colour, string> = {
  green: 'Grøn',
  yellow: 'Gul',
  red: 'Rød',
};

/** The user named the scales; they are written the same everywhere. */
export const SCALE_NAMES: Record<Scale, string> = {
  wellbeing: 'Trivsel',
  readiness: 'Parathed',
};

/** "Trivslen", "Paratheden": the scale as the subject of a sentence. */
const SCALE_SUBJECTS: Record<Scale, string> = {
  wellbeing: 'Trivslen',
  readiness: 'Paratheden',
};

/** The scale and its colour, for example "Trivsel: Gul" or "Parathed:
 * Ingen farve". */
export function ratingText(scale: Scale, colour: Colour | null): string {
  const name = colour ? COLOUR_NAMES[colour] : 'Ingen farve';
  return `${SCALE_NAMES[scale]}: ${name}`;
}

/** The accessible name of a status swatch: the scale, the colour and the
 * date of the vurdering it is from (DESIGN.md Accessibility of Colour). */
export function swatchLabel(
  scale: Scale,
  colour: Colour | null,
  heldOn: string,
): string {
  return `${ratingText(scale, colour)}, ${longDate(heldOn)}`;
}

/** What changed for a student who dropped on a scale, for example
 * "Paratheden er faldet fra Grøn til Gul" (DESIGN.md Drop Marker). */
export function dropText(scale: Scale, { from, to }: ColourDrop): string {
  return `${SCALE_SUBJECTS[scale]} er faldet fra ${COLOUR_NAMES[from]} til ${COLOUR_NAMES[to]}`;
}

/** The strip of a scale, for its accessible name, for example "Trivsel i
 * de seneste vurderinger". */
export function stripLabel(scale: Scale, reviews: string): string {
  return `${SCALE_NAMES[scale]} i ${reviews}`;
}

/** Which vurderinger a colour graph shows: those of the last 12 months, as
 * on the overview and the review screen, or all of them, as in a history. */
export type GraphSpan = 'lastYear' | 'wholeHistory';

const GRAPH_SPANS: Record<GraphSpan, string> = {
  lastYear: 'de seneste 12 måneder',
  wholeHistory: 'i alle vurderingerne',
};

/** A colour graph's accessible name, for example "Trivsel de seneste 12
 * måneder". */
export function graphLabel(scale: Scale, span: GraphSpan): string {
  return `${SCALE_NAMES[scale]} ${GRAPH_SPANS[span]}`;
}

/** The end of a colour graph's time axis: "i dag", or the last day of a
 * former student's history in the short format. */
export function graphEndText(end: string, endsToday: boolean): string {
  return endsToday ? 'i dag' : shortDate(end);
}
