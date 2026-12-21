import { useEffect, useRef, useState } from 'react';

import { saveEntry, type ReviewList, type ReviewPage } from '../../api';
import type { Saver } from '../../components/useSaver';
import { entryFrom, type Draft } from './drafts';
import { newEditor, openEditors, type Editor } from './editors';
import type { ReviewMemory, ReviewPlace } from './reviewPlace';

interface EditorsOptions {
  page: ReviewPage;
  /** What the screen kept when the user last left it. */
  memory: ReviewMemory | null;
  saver: Pick<Saver, 'save' | 'saveSoon'>;
  /** Takes the student list each save answers with. */
  onSaved: (list: ReviewList) => void;
}

/** The open editors, per student, with what was typed
 * (features/individual-reviews.md Saving). What was typed comes before the
 * core's copy, which lacks any change that could not be saved. Each change
 * goes to the core within the second, or at once with `now`, keyed by the
 * student and the vurdering's date, which the save names. */
export function useEditors({ page, memory, saver, onSaved }: EditorsOptions) {
  const [editors, setEditors] = useState(() => openEditors(page, memory));

  /** Opens an empty editor for a new vurdering dated the screen's date. */
  function start(studentId: number) {
    setEditors((all) => new Map(all).set(studentId, newEditor(page.today)));
  }

  function change(studentId: number, draft: Draft, now: boolean) {
    const editor = editors.get(studentId);
    if (!editor) return;
    setEditors((all) => new Map(all).set(studentId, { ...editor, draft }));
    const write = async () => {
      onSaved(
        await saveEntry(studentId, editor.heldOn, entryFrom(draft), page.today),
      );
    };
    const key = `entry ${String(studentId)} ${editor.heldOn}`;
    if (now) void saver.save(write, key);
    else saver.saveSoon(write, key);
  }

  return { editors, start, change };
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
