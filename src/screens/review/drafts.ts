import type { Colour, Entry } from '../../api';
import { fieldsFor, texts, type ActionPointField } from './actionPoints';

/** A student's entry as the editor holds it while it is typed. The editor's
 * copy is what the screen shows; the core only gets a copy to save, so its
 * answers never overwrite what the typist has typed since. */
export interface Draft {
  colour: Colour | null;
  summary: string;
  actionPoints: readonly ActionPointField[];
}

export function draftFor(entry: Entry | null): Draft {
  return {
    colour: entry?.colour ?? null,
    summary: entry?.summary ?? '',
    actionPoints: fieldsFor(entry?.actionPoints ?? []),
  };
}

export function entryFrom(draft: Draft): Entry {
  return {
    colour: draft.colour,
    summary: draft.summary,
    actionPoints: texts(draft.actionPoints),
  };
}
