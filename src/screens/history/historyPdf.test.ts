import { describe, expect, it } from 'vitest';

import type {
  Entry,
  History,
  HistoryEntry,
  PdfBlock,
  Student,
} from '../../api';
import { entry, point, rating } from '../../test/fixtures';
import { pdfDocument, pdfFileName } from './historyPdf';

const mads: Student = {
  id: 1,
  name: 'Mads Bøgh',
  start: { term: 'august', year: 2025 },
  semester: 3,
  archivedOn: null,
  current: true,
  focus: [],
};

function history(student: Student, entries: HistoryEntry[]): History {
  return {
    student,
    entries,
    period: { start: '2025-12-10', end: '2026-12-10' },
    today: '2026-12-10',
  };
}

function dated(
  id: number,
  heldOn: string,
  semester: number | null,
  written: Entry,
): HistoryEntry {
  return { id, heldOn, semester, ...written };
}

const block = (style: PdfBlock['style'], text: string): PdfBlock => ({
  style,
  text,
});

describe("the PDF of a student's history", () => {
  it('has the student, where it is from, and every vurdering newest first', () => {
    const document = pdfDocument(
      history(mads, [
        dated(
          1,
          '2026-03-10',
          2,
          entry(
            'green',
            'Trives.\nGod uge.',
            ['Ring til mor', 'Ros arbejdet'],
            rating('yellow', 'Søger praktik.'),
          ),
        ),
        dated(2, '2026-12-09', 3, entry(null, '', ['Følg op'])),
      ]),
      [],
    );

    expect(document.title).toBe('Mads Bøgh');
    expect(document.blocks).toEqual([
      block('title', 'Mads Bøgh'),
      block('text', 'Startede august 2025'),
      block(
        'note',
        'Gemt den 10. december 2026 fra Elevgennemgang, AspIT Sønderjylland.',
      ),
      block('heading', '9. december 2026 · 3. semester'),
      block('label', 'Trivsel: Ingen farve'),
      block('label', 'Parathed: Ingen farve'),
      block('label', 'Handlinger'),
      block('point', 'Følg op'),
      block('heading', '10. marts 2026 · 2. semester'),
      block('label', 'Trivsel: Grøn'),
      block('text', 'Trives.\nGod uge.'),
      block('label', 'Parathed: Gul'),
      block('text', 'Søger praktik.'),
      block('label', 'Handlinger'),
      block('point', 'Ring til mor'),
      block('point', 'Ros arbejdet'),
    ]);
  });

  it('gives a former student their archive date', () => {
    const former: Student = {
      ...mads,
      archivedOn: '2026-11-02',
      current: false,
    };

    expect(pdfDocument(history(former, []), []).blocks[1]).toEqual(
      block('text', 'Startede august 2025 · Tidligere elev siden 02-11-2026'),
    );
  });

  it('says so when the student has no vurderinger', () => {
    expect(pdfDocument(history(mads, []), []).blocks.at(-1)).toEqual(
      block('text', 'Eleven har ingen vurderinger endnu'),
    );
  });

  it('says "Ingen handlinger" for a vurdering without action points', () => {
    const document = pdfDocument(
      history(mads, [dated(1, '2026-12-09', 3, entry('green', ''))]),
      [],
    );

    expect(document.blocks.slice(-2)).toEqual([
      block('label', 'Handlinger'),
      block('text', 'Ingen handlinger'),
    ]);
  });

  it("says so when the student had not started on a vurdering's date", () => {
    const document = pdfDocument(
      history(mads, [dated(1, '2025-06-01', null, entry('green', ''))]),
      [],
    );

    expect(document.blocks).toContainEqual(
      block('heading', '1. juni 2025 · Ikke startet på vurderingens dato'),
    );
  });
});

describe("the PDF's suggested file name", () => {
  it('is the app, the student and the date', () => {
    expect(pdfFileName('Mads Bøgh', '2026-12-10')).toBe(
      'Elevgennemgang - Mads Bøgh - 2026-12-10.pdf',
    );
  });

  it('leaves out what Windows does not allow in a file name', () => {
    expect(pdfFileName('Mads / Bo: "Ø"?*<>|\\', '2026-12-10')).toBe(
      'Elevgennemgang - Mads Bo Ø - 2026-12-10.pdf',
    );
  });
});

describe('staff in the PDF', () => {
  const staff = [
    { id: 1, name: 'Karen Søgaard', initials: 'KASØ', photo: null },
    { id: 2, name: 'Bo Ravn', initials: 'BORA', photo: null },
  ];

  it("names the student's Fokus and each action point's responsible staff by full name", () => {
    const document = pdfDocument(
      history({ ...mads, focus: [1, 2] }, [
        dated(1, '2026-12-09', 3, {
          ...entry('green', ''),
          actionPoints: [
            point('Ring til mor', [1, 2]),
            point('Følg op', [1]),
            point('Ros arbejdet'),
          ],
        }),
      ]),
      staff,
    );

    expect(document.blocks.slice(0, 3)).toEqual([
      block('title', 'Mads Bøgh'),
      block('text', 'Startede august 2025'),
      block('text', 'Fokus: Bo Ravn og Karen Søgaard'),
    ]);
    expect(document.blocks.filter(({ style }) => style === 'point')).toEqual([
      block('point', 'Ring til mor (ansvarlige: Bo Ravn og Karen Søgaard)'),
      block('point', 'Følg op (ansvarlig: Karen Søgaard)'),
      block('point', 'Ros arbejdet'),
    ]);
  });

  it('says nothing about Fokus for a student without', () => {
    const document = pdfDocument(history(mads, []), staff);

    expect(document.blocks.map(({ text }) => text)).not.toContain(
      expect.stringContaining('Fokus'),
    );
  });
});
