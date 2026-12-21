import { describe, expect, it } from 'vitest';

import type {
  DatedEntry,
  ReviewPage,
  ReviewStudent,
  StudentEntries,
  Swatch,
} from '../../api';
import { colours, entry, NO_COLOURS } from '../../test/fixtures';
import { draftFor, entryFrom } from './drafts';
import {
  editorFor,
  newEditor,
  openEditors,
  pastEntryFor,
  stripFor,
  type Editor,
} from './editors';

const TODAY = '2026-12-09';

function student(id: number, canStart = true): ReviewStudent {
  return {
    id,
    name: `Elev ${String(id)}`,
    semester: 3,
    colours: NO_COLOURS,
    lacksWellbeing: false,
    rated: false,
    canStart,
  };
}

const dated = (heldOn: string, text: string): DatedEntry => ({
  heldOn,
  ...entry('green', text),
});

const swatch = (heldOn: string): Swatch => ({
  heldOn,
  colours: colours('green'),
});

function entriesOf(
  studentId: number,
  latest: DatedEntry | null = null,
  previous: DatedEntry | null = null,
): StudentEntries {
  return {
    studentId,
    latest,
    previous,
    strip: [null, null, null, null, swatch('2026-08-12'), swatch('2026-10-01')],
    stripBeforeNew: [
      null,
      null,
      null,
      swatch('2026-08-12'),
      swatch('2026-10-01'),
    ],
    focus: [],
  };
}

function pageOf(
  students: ReviewStudent[],
  entries: StudentEntries[],
): ReviewPage {
  return {
    today: TODAY,
    list: {
      students,
      progress: { coloured: 0, total: students.length, complete: false },
    },
    entries,
    limits: { textMaxChars: 2000, actionPointMaxChars: 300 },
  };
}

describe('the editors open when the review screen opens', () => {
  it("open each student's latest vurdering dated today, and nothing for the others", () => {
    const today = dated(TODAY, 'I dag.');
    const editors = openEditors(
      pageOf(
        [student(1, false), student(2)],
        [entriesOf(1, today), entriesOf(2, dated('2026-10-01', 'Oktober.'))],
      ),
      null,
    );

    expect([...editors.keys()]).toEqual([1]);
    const opened = editors.get(1);
    expect(opened?.heldOn).toBe(TODAY);
    expect(opened?.holds).toBe('latest');
    expect(opened && entryFrom(opened.draft)).toEqual(entry('green', 'I dag.'));
  });

  it('keep what the screen kept, before the latest vurdering of today', () => {
    const kept: Editor = {
      heldOn: TODAY,
      holds: 'latest',
      draft: draftFor(entry('red', 'Ikke gemt endnu.')),
      stored: true,
      changed: true,
    };
    const editors = openEditors(
      pageOf([student(1, false)], [entriesOf(1, dated(TODAY, 'Gemt.'))]),
      { studentId: 1, index: 0, editors: new Map([[1, kept]]) },
    );

    expect(editors.get(1)).toBe(kept);
  });

  it('keep a new vurdering with nothing typed, which is not stored', () => {
    const started = newEditor(TODAY);
    const editors = openEditors(
      pageOf([student(2)], [entriesOf(2, dated('2026-10-01', 'Oktober.'))]),
      { studentId: 2, index: 0, editors: new Map([[2, started]]) },
    );

    expect(editors.get(2)).toEqual(started);
  });

  it('take a new vurdering that was stored as the latest', () => {
    const started = {
      ...newEditor(TODAY),
      draft: draftFor(entry('green', 'Gemt.')),
      changed: true,
    };
    const editors = openEditors(
      pageOf([student(2, false)], [entriesOf(2, dated(TODAY, 'Gemt.'))]),
      { studentId: 2, index: 0, editors: new Map([[2, started]]) },
    );

    expect(editors.get(2)).toEqual({
      ...started,
      holds: 'latest',
      stored: true,
    });
  });

  it('forget a new vurdering with nothing typed once the screen is read on another day', () => {
    const yesterday = newEditor('2026-12-08');
    const editors = openEditors(
      pageOf([student(2)], [entriesOf(2, dated('2026-10-01', 'Oktober.'))]),
      { studentId: 2, index: 0, editors: new Map([[2, yesterday]]) },
    );

    expect(editors.has(2)).toBe(false);
  });

  it('keep a new vurdering of another day that something was typed in', () => {
    const yesterday = {
      ...newEditor('2026-12-08'),
      draft: draftFor(entry('green', 'Ikke gemt endnu.')),
      changed: true,
    };
    const editors = openEditors(
      pageOf([student(2)], [entriesOf(2, dated('2026-10-01', 'Oktober.'))]),
      { studentId: 2, index: 0, editors: new Map([[2, yesterday]]) },
    );

    expect(editors.get(2)).toBe(yesterday);
  });

  it('open the latest vurdering of the student chosen on Handlinger, whatever its date', () => {
    const october = dated('2026-10-01', 'Oktober.');
    const editors = openEditors(
      pageOf([student(1), student(2)], [entriesOf(1, october), entriesOf(2)]),
      null,
      1,
    );

    expect(editors.get(1)?.heldOn).toBe('2026-10-01');
    expect(editors.get(1)?.holds).toBe('latest');
    expect(editors.has(2)).toBe(false);
  });

  it('keep an editor something was typed in for the student chosen on Handlinger', () => {
    const started = {
      ...newEditor(TODAY),
      draft: draftFor(entry('red', 'Ny.')),
      changed: true,
      stored: true,
    };
    const editors = openEditors(
      pageOf([student(1)], [entriesOf(1, dated('2026-10-01', 'Oktober.'))]),
      { studentId: 1, index: 0, editors: new Map([[1, started]]) },
      1,
    );

    expect(editors.get(1)).toBe(started);
  });

  it('open the latest of the student chosen on Handlinger in place of a new vurdering with nothing typed', () => {
    const editors = openEditors(
      pageOf([student(1)], [entriesOf(1, dated('2026-10-01', 'Oktober.'))]),
      { studentId: 1, index: 0, editors: new Map([[1, newEditor(TODAY)]]) },
      1,
    );

    expect(editors.get(1)?.holds).toBe('latest');
    expect(editors.get(1)?.heldOn).toBe('2026-10-01');
  });

  it('forget an editor kept for a student no longer on the screen', () => {
    const editors = openEditors(pageOf([student(1)], [entriesOf(1)]), {
      studentId: 9,
      index: 0,
      editors: new Map([[9, newEditor(TODAY)]]),
    });

    expect(editors.size).toBe(0);
  });
});

describe('what stands beside the editor', () => {
  const latest = dated('2026-10-01', 'Oktober.');
  const previous = dated('2026-08-12', 'August.');
  const entries = entriesOf(1, latest, previous);

  it('is the latest vurdering without the editor', () => {
    expect(pastEntryFor(entries, null)).toEqual({
      beside: 'latest',
      entry: latest,
    });
  });

  it('is the latest vurdering beside a new one', () => {
    expect(pastEntryFor(entries, newEditor(TODAY))).toEqual({
      beside: 'previous',
      entry: latest,
    });
  });

  it('is the one before the latest when the latest is in the editor', () => {
    const editor = editorFor(latest);

    expect(pastEntryFor(entries, editor)).toEqual({
      beside: 'previous',
      entry: previous,
    });
  });

  it('is nothing for a student without vurderinger', () => {
    expect(pastEntryFor(entriesOf(2), newEditor(TODAY)).entry).toBeNull();
    expect(pastEntryFor(entriesOf(2), null).entry).toBeNull();
  });
});

describe('the latest vurdering in the editor', () => {
  it('holds the latest with its date and what it says', () => {
    const latest = dated('2026-10-01', 'Oktober.');

    const editor = editorFor(latest);

    expect(editor.heldOn).toBe('2026-10-01');
    expect(editor.holds).toBe('latest');
    expect(entryFrom(editor.draft)).toEqual(entry('green', 'Oktober.'));
  });
});

describe('a new vurdering started after the latest in the editor was cleared', () => {
  const latest = dated('2026-10-01', 'Oktober.');
  const previous = dated('2026-08-12', 'August.');
  const started = { ...newEditor(TODAY), latestTyped: null };

  it('has the vurdering before the cleared one beside it', () => {
    expect(pastEntryFor(entriesOf(1, latest, previous), started)).toEqual({
      beside: 'previous',
      entry: previous,
    });
  });

  it('ends the strip with the ones before the cleared one, then its own', () => {
    expect(stripFor(entriesOf(1, latest, previous), started)).toEqual([
      null,
      null,
      null,
      null,
      swatch('2026-08-12'),
      { heldOn: TODAY, colours: NO_COLOURS },
    ]);
  });
});

describe('a new vurdering started while the latest was in the editor', () => {
  const stored = dated('2026-10-01', 'Oktober.');
  const typed = { heldOn: '2026-10-01', ...entry('red', 'Rettet.') };
  const started = { ...newEditor(TODAY), latestTyped: typed };

  it('has the latest as it was typed beside it', () => {
    expect(pastEntryFor(entriesOf(1, stored), started)).toEqual({
      beside: 'previous',
      entry: typed,
    });
  });

  it("ends the strip with the latest's typed colours before its own", () => {
    expect(stripFor(entriesOf(1, stored), started)).toEqual([
      null,
      null,
      null,
      swatch('2026-08-12'),
      { heldOn: '2026-10-01', colours: colours('red') },
      { heldOn: TODAY, colours: NO_COLOURS },
    ]);
  });
});

describe("the review screen's strip", () => {
  const entries = entriesOf(1, dated('2026-10-01', 'Oktober.'));

  it('is the strip the core chose without the editor', () => {
    expect(stripFor(entries, null)).toBe(entries.strip);
  });

  it("ends with a new vurdering's colours after the five before it", () => {
    const editor = {
      ...newEditor(TODAY),
      draft: draftFor(entry('red', '')),
    };

    expect(stripFor(entries, editor)).toEqual([
      ...entries.stripBeforeNew,
      { heldOn: TODAY, colours: colours('red') },
    ]);
  });

  it("puts the latest vurdering's colours as they are chosen in its place", () => {
    const editor: Editor = {
      ...editorFor(dated('2026-10-01', 'Oktober.')),
      draft: draftFor(entry('yellow', 'Oktober.')),
    };

    expect(stripFor(entries, editor)).toEqual([
      null,
      null,
      null,
      null,
      swatch('2026-08-12'),
      { heldOn: '2026-10-01', colours: colours('yellow') },
    ]);
  });
});
