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
    };
    const editors = openEditors(
      pageOf([student(2, false)], [entriesOf(2, dated(TODAY, 'Gemt.'))]),
      { studentId: 2, index: 0, editors: new Map([[2, started]]) },
    );

    expect(editors.get(2)).toEqual({ ...started, holds: 'latest' });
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
    const editor: Editor = {
      heldOn: latest.heldOn,
      holds: 'latest',
      draft: draftFor(latest),
    };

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
      heldOn: '2026-10-01',
      holds: 'latest',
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
