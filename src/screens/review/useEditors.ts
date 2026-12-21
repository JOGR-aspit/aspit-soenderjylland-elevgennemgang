import { useEffect, useRef, useState } from 'react';

import {
  saveEntry,
  type ReviewList,
  type ReviewPage,
  type SaveAnswer,
  type StudentEntries,
} from '../../api';
import type { Saver } from '../../components/useSaver';
import { entryFrom, type Draft } from './drafts';
import {
  editorFor,
  editorKey,
  newEditor,
  openEditors,
  type Editor,
} from './editors';
import type { ReviewMemory, ReviewPlace } from './reviewPlace';

interface EditorsOptions {
  page: ReviewPage;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  /** The student chosen on Handlinger, whose latest vurdering opens in the
   * editor. */
  chosen: number | null;
  saver: Pick<Saver, 'save' | 'saveSoon' | 'flush'>;
  /** Takes the student list each save answers with. */
  onSaved: (list: ReviewList) => void;
}

/** The open editors, per student, with what was typed
 * (features/individual-reviews.md Saving). What was typed comes before the
 * core's copy, which lacks any change that could not be saved. Each change
 * goes to the core within the second, or at once with `now`, keyed by the
 * student and the vurdering's date, which the save names. */
export function useEditors({
  page,
  memory,
  chosen,
  saver,
  onSaved,
}: EditorsOptions) {
  const [editors, setEditors] = useState(() =>
    openEditors(page, memory, chosen),
  );
  /** What the screen shows for each student besides the editor: the
   * page's, until a date change answers with the student's anew. */
  const [entries, setEntries] = useState(page.entries);
  /** The student for whom "Start ny vurdering" was refused, because what
   * was typed in their latest vurdering could not be saved. */
  const [refused, setRefused] = useState<number | null>(null);
  /** "Ret dato" is open, and whether what was typed for the student was
   * still unsaved when it opened. */
  const [dateChange, setDateChange] = useState<{ unsaved: boolean } | null>(
    null,
  );
  /** Whether each editor's vurdering is stored, by `editorKey`, as the
   * latest answer said. A save reads it when it runs, after the answers to
   * the saves before it, so it never names a stored vurdering new. */
  const storedNow = useRef(
    new Map(
      [...editors].map(([studentId, editor]) => [
        editorKey(studentId, editor.heldOn),
        editor.stored,
      ]),
    ),
  );

  /** Takes a save's answer for the student's vurdering dated `heldOn`. */
  function answered(studentId: number, heldOn: string, answer: SaveAnswer) {
    storedNow.current.set(editorKey(studentId, heldOn), answer.stored);
    setEditors((all) => {
      const editor = all.get(studentId);
      return editor?.heldOn === heldOn
        ? new Map(all).set(studentId, { ...editor, stored: answer.stored })
        : all;
    });
    onSaved(answer.list);
  }

  /** Opens the student's latest vurdering in the editor ("Redigér
   * vurdering"). */
  function edit(studentId: number) {
    const latest = entries.find((each) => each.studentId === studentId)?.latest;
    if (latest) {
      storedNow.current.set(editorKey(studentId, latest.heldOn), true);
      setEditors((all) => new Map(all).set(studentId, editorFor(latest)));
    }
  }

  /** Opens an empty editor for a new vurdering dated the screen's date.
   * What was typed in the student's latest vurdering is saved first; when
   * it cannot be, nothing starts and `refused` names the student. */
  async function start(studentId: number) {
    const open = editors.get(studentId);
    const openKey = open && editorKey(studentId, open.heldOn);
    if (openKey && !(await saver.flush(openKey))) {
      setRefused(studentId);
      return;
    }
    setRefused(null);
    const started = newEditor(page.today);
    storedNow.current.set(editorKey(studentId, started.heldOn), false);
    // The latest as typed, or null when it was cleared and so deleted.
    const latestTyped =
      open &&
      (storedNow.current.get(openKey ?? '')
        ? { heldOn: open.heldOn, ...entryFrom(open.draft) }
        : null);
    setEditors((all) =>
      new Map(all).set(
        studentId,
        latestTyped === undefined ? started : { ...started, latestTyped },
      ),
    );
  }

  /** Saves what was typed in the student's editor, and tells whether it is
   * saved. */
  function saveTyped(studentId: number): Promise<boolean> {
    const open = editors.get(studentId);
    return open
      ? saver.flush(editorKey(studentId, open.heldOn))
      : Promise.resolve(true);
  }

  /** Opens "Ret dato" for the vurdering in the student's editor once what
   * was typed is saved, so the date only moves a vurdering the file has as
   * typed. */
  async function askToChangeDate(studentId: number) {
    setDateChange({ unsaved: !(await saveTyped(studentId)) });
  }

  function change(studentId: number, draft: Draft, now: boolean) {
    const editor = editors.get(studentId);
    if (!editor) return;
    setEditors((all) =>
      new Map(all).set(studentId, { ...editor, draft, changed: true }),
    );
    const { heldOn } = editor;
    const key = editorKey(studentId, heldOn);
    const write = async () => {
      const stored = storedNow.current.get(key) ?? false;
      answered(
        studentId,
        heldOn,
        await saveEntry(
          studentId,
          heldOn,
          stored,
          entryFrom(draft),
          page.today,
        ),
      );
    };
    if (now) void saver.save(write, key);
    else saver.saveSoon(write, key);
  }

  /** The vurdering in the student's editor has moved to `heldOn`
   * ("Ret dato"): it is their latest, and `shown` is what the screen shows
   * for them now. */
  function moved(studentId: number, heldOn: string, shown: StudentEntries) {
    const editor = editors.get(studentId);
    if (!editor) return;
    storedNow.current.set(editorKey(studentId, heldOn), true);
    setEditors((all) =>
      new Map(all).set(studentId, {
        heldOn,
        holds: 'latest',
        draft: editor.draft,
        stored: true,
        changed: editor.changed,
      }),
    );
    setEntries((all) =>
      all.map((each) => (each.studentId === studentId ? shown : each)),
    );
  }

  return {
    editors,
    entries,
    refused,
    dateChange,
    edit,
    start,
    change,
    moved,
    askToChangeDate,
    saveTyped,
    /** Forgets a refused start, when another student opens. */
    forgetRefusal: () => {
      setRefused(null);
    },
    closeDateChange: () => {
      setDateChange(null);
    },
  };
}

/** Hands `onLeave` what the screen keeps when it goes away: where it was,
 * and the open editors with what was typed. */
export function useKeepOnLeave(
  place: ReviewPlace | null,
  editors: ReadonlyMap<number, Editor>,
  onLeave: (memory: ReviewMemory) => void,
) {
  const kept = useRef<ReviewMemory | null>(null);
  const { studentId, index } = place ?? {};
  useEffect(() => {
    kept.current =
      studentId === undefined || index === undefined
        ? null
        : { studentId, index, editors };
  }, [studentId, index, editors]);
  useEffect(
    () => () => {
      if (kept.current) onLeave(kept.current);
    },
    [onLeave],
  );
}
