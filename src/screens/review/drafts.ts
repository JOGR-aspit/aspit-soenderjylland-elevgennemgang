import type { ByScale, Entry, Rating } from '../../api';
import {
  actionPointsOf,
  fieldsFor,
  type ActionPointField,
} from './actionPoints';

/** A student's entry as the editor holds it while it is typed: a rating on
 * each scale and the action point fields. The editor's copy is what the
 * screen shows; the core only gets a copy to save, so its answers never
 * overwrite what the typist has typed since. */
export interface Draft extends ByScale<Rating> {
  actionPoints: readonly ActionPointField[];
}

const NO_RATING: Rating = { colour: null, text: '' };

export function draftFor(entry: Entry | null): Draft {
  return {
    wellbeing: entry?.wellbeing ?? NO_RATING,
    readiness: entry?.readiness ?? NO_RATING,
    actionPoints: fieldsFor(entry?.actionPoints ?? []),
  };
}

export function entryFrom(draft: Draft): Entry {
  return {
    wellbeing: draft.wellbeing,
    readiness: draft.readiness,
    actionPoints: actionPointsOf(draft.actionPoints),
  };
}
