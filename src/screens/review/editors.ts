import type { DatedEntry, ReviewPage, StudentEntries, Swatch } from '../../api';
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
   * beside the editor and where its point goes in the graphs. */
  holds: 'new' | 'latest';
  draft: Draft;
  /** The vurdering is in the file, as the core last said: a new one once
   * something is typed in it, and no longer once everything in it is
   * cleared. Only a stored vurdering has a date to correct. */
  stored: boolean;
  /** Something has been typed in this editor while the window was open. */
  changed: boolean;
  /** For a new vurdering started while the student's latest was open in
   * the editor: the latest as it was typed then, which the page's copy
   * lacks, or null when it was cleared, so the one before it is the
   * student's latest again. It stands beside the new one, and its colours
   * are the latest's point in the graphs. */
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
    changed: false,
  };
}

/** The student's latest vurdering in the editor, as stored. */
export function editorFor(latest: DatedEntry): Editor {
  return {
    heldOn: latest.heldOn,
    holds: 'latest',
    draft: draftFor(latest),
    stored: true,
    changed: false,
  };
}

/** The editors open when the screen opens: those it kept while the user was
 * away, and the latest vurdering of each student who has one dated today,
 * because a student has one vurdering a day, and of the student chosen on
 * Handlinger to correct it (`chosen`). */
export function openEditors(
  page: ReviewPage,
  memory: ReviewMemory | null,
  chosen: number | null = null,
): Map<number, Editor> {
  const editors = new Map<number, Editor>();
  for (const student of page.list.students) {
    const latest =
      page.entries.find(({ studentId }) => studentId === student.id)?.latest ??
      null;
    const isChosen = student.id === chosen;
    const kept = keptEditor(
      memory?.editors.get(student.id),
      latest,
      page.today,
      isChosen,
    );
    if (kept) {
      editors.set(student.id, kept);
    } else if (latest && (!student.canStart || isChosen)) {
      editors.set(student.id, editorFor(latest));
    }
  }
  return editors;
}

/** A student's kept editor as it opens again. A new vurdering that the page
 * now has as the student's latest is their latest. A new vurdering nothing
 * was typed in gives way to the chosen student's latest, and is forgotten
 * once the screen is read on another day, since a new vurdering gets the
 * date the screen shows. */
function keptEditor(
  remembered: Editor | undefined,
  latest: DatedEntry | null,
  today: string,
  isChosen: boolean,
): Editor | undefined {
  if (!remembered || remembered.holds === 'latest') return remembered;
  if (!remembered.stored && !remembered.changed) {
    return isChosen || remembered.heldOn !== today ? undefined : remembered;
  }
  return latest?.heldOn === remembered.heldOn
    ? { ...remembered, holds: 'latest', stored: true }
    : remembered;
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

/** The points of the student's graphs on the review screen: their
 * vurderinger in the period, as the core sent them, and with the editor
 * open, its vurdering at its date, following the colours as they are
 * chosen. The latest is the last of them when it is in the period; the
 * editor's vurdering takes its place when it is the latest, and a latest
 * moved to before the period has no point. */
export function swatchesFor(
  entries: StudentEntries | undefined,
  editor: Editor | null,
): readonly Swatch[] {
  if (!entries) return [];
  const stored = entries.swatches;
  if (!editor) return stored;
  const last = stored.at(-1);
  const latest = last?.heldOn === entries.latest?.heldOn ? last : undefined;
  const before = latest ? stored.slice(0, -1) : stored;
  const swatch = { heldOn: editor.heldOn, colours: coloursOf(editor.draft) };
  if (editor.holds === 'latest') return latest ? [...before, swatch] : stored;
  const typed = editor.latestTyped;
  // Cleared, the latest is gone, and the ones before it come before the new
  // one; typed, it shows the colours typed.
  const shownLatest =
    !latest || typed === null
      ? []
      : [typed ? { heldOn: typed.heldOn, colours: coloursOf(typed) } : latest];
  return [...before, ...shownLatest, swatch];
}
