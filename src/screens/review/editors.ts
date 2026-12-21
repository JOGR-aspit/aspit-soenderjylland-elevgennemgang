import type { DatedEntry, ReviewPage, StudentEntries, Strip } from '../../api';
import { coloursOf } from '../../components/scales';
import { draftFor, type Draft } from './drafts';
import type { ReviewMemory } from './reviewPlace';

/** The vurdering in a student's editor (features/individual-reviews.md):
 * its date, which vurdering it is, and what was typed. The screen keeps it
 * while the window is open, also when nothing is typed yet. */
export interface Editor {
  /** YYYY-MM-DD, the date its saves name. */
  heldOn: string;
  /** "new" for a vurdering started on the screen, "latest" for the
   * student's latest vurdering as the page has it. It decides what stands
   * beside the editor and how the strip ends. */
  holds: 'new' | 'latest';
  draft: Draft;
  /** The vurdering is in the file, as the core last said: a new one once
   * something is typed in it, and no longer once everything in it is
   * cleared. Only a stored vurdering has a date to correct. */
  stored: boolean;
  /** For a new vurdering started while the student's latest was open in
   * the editor: the latest as it was typed then, which the page's copy
   * lacks, or null when it was cleared, so the one before it is the
   * student's latest again. It stands beside the new one and ends the
   * strip before it. */
  latestTyped?: DatedEntry | null;
}

/** The key of the saves of a student's vurdering on a date, which a save
 * names: a later save with the key carries everything an earlier one did. */
export function editorKey(studentId: number, heldOn: string): string {
  return `entry ${String(studentId)} ${heldOn}`;
}

/** A new vurdering, empty and dated `today`, the date the screen was read
 * on. */
export function newEditor(today: string): Editor {
  return {
    heldOn: today,
    holds: 'new',
    draft: draftFor(null),
    stored: false,
  };
}

/** The student's latest vurdering in the editor, as stored. */
export function editorFor(latest: DatedEntry): Editor {
  return {
    heldOn: latest.heldOn,
    holds: 'latest',
    draft: draftFor(latest),
    stored: true,
  };
}

/** The editors open when the screen opens: those it kept while the user was
 * away, and the latest vurdering of each student who has one dated today,
 * because a student has one vurdering a day, and of the student chosen on
 * Handlinger to correct it (`chosen`). A kept new vurdering that the page
 * now has as the student's latest is their latest. */
export function openEditors(
  page: ReviewPage,
  memory: ReviewMemory | null,
  chosen: number | null = null,
): Map<number, Editor> {
  const editors = new Map<number, Editor>();
  for (const student of page.list.students) {
    const entries = page.entries.find(
      ({ studentId }) => studentId === student.id,
    );
    const latest = entries?.latest ?? null;
    const kept = memory?.editors.get(student.id);
    if (kept) {
      const stored = kept.holds === 'new' && latest?.heldOn === kept.heldOn;
      editors.set(
        student.id,
        stored ? { ...kept, holds: 'latest', stored: true } : kept,
      );
    } else if (latest && (!student.canStart || student.id === chosen)) {
      editors.set(student.id, editorFor(latest));
    }
  }
  return editors;
}

/** The read-only vurdering beside the editor, or in its place without it:
 * the student's latest without the editor ("Seneste vurdering"), and
 * otherwise the one before the vurdering in the editor ("Forrige
 * vurdering"). */
export function pastEntryFor(
  entries: StudentEntries | undefined,
  editor: Editor | null,
): { beside: 'latest' | 'previous'; entry: DatedEntry | null } {
  if (!editor) return { beside: 'latest', entry: entries?.latest ?? null };
  if (editor.holds === 'latest') {
    return { beside: 'previous', entry: entries?.previous ?? null };
  }
  const latest =
    editor.latestTyped === undefined
      ? entries?.latest
      : (editor.latestTyped ?? entries?.previous);
  return { beside: 'previous', entry: latest ?? null };
}

/** The student's strip on the review screen: their most recent vurderinger
 * as the core chose them, and with the editor open, its vurdering last,
 * following the colours as they are chosen. */
export function stripFor(
  entries: StudentEntries | undefined,
  editor: Editor | null,
): Strip {
  if (!entries) return [];
  if (!editor) return entries.strip;
  const swatch = { heldOn: editor.heldOn, colours: coloursOf(editor.draft) };
  if (editor.holds === 'latest') return [...entries.strip.slice(0, -1), swatch];
  const typed = editor.latestTyped;
  if (typed === null) {
    // The latest was cleared: the ones before it come before the new one.
    return [...entries.strip.slice(0, -1), swatch];
  }
  const before = typed
    ? [
        ...entries.stripBeforeNew.slice(0, -1),
        { heldOn: typed.heldOn, colours: coloursOf(typed) },
      ]
    : entries.stripBeforeNew;
  return [...before, swatch];
}
