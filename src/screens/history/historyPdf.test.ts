import { describe, expect, it } from 'vitest';

import type { History, PdfBlock, Student } from '../../api';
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

function history(student: Student, reviews: History['reviews']): History {
  return { student, reviews, today: '2026-12-10' };
}

const block = (style: PdfBlock['style'], text: string): PdfBlock => ({
  style,
  text,
});

describe("the PDF of a student's history", () => {
  it('has the student, where it is from, and every review newest first', () => {
    const document = pdfDocument(
      history(mads, [
        {
          reviewId: 1,
          heldOn: '2026-03-10',
          semester: 2,
          entry: entry(
            'green',
            'Trives.\nGod uge.',
            ['Ring til mor', 'Ros arbejdet'],
            rating('yellow', 'Søger praktik.'),
          ),
        },
        { reviewId: 2, heldOn: '2026-08-12', semester: 3, entry: null },
        {
          reviewId: 3,
          heldOn: '2026-12-09',
          semester: 3,
          entry: entry(null, ''),
        },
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
      block('text', 'Ingen handlinger'),
      block('heading', '12. august 2026 · 3. semester'),
      block('text', 'Ingen vurdering i denne gennemgang'),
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

  it('says so when the student has not taken part in a review', () => {
    expect(pdfDocument(history(mads, []), []).blocks.at(-1)).toEqual(
      block('text', 'Eleven har ikke deltaget i nogen gennemgang'),
    );
  });

  it('says so when the student had not started on a review date', () => {
    const document = pdfDocument(
      history(mads, [
        { reviewId: 1, heldOn: '2025-06-01', semester: null, entry: null },
      ]),
      [],
    );

    expect(document.blocks).toContainEqual(
      block('heading', '1. juni 2025 · Ikke startet på gennemgangens dato'),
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
        {
          reviewId: 1,
          heldOn: '2026-12-09',
          semester: 3,
          entry: {
            ...entry('green', ''),
            actionPoints: [
              point('Ring til mor', [1, 2]),
              point('Følg op', [1]),
              point('Ros arbejdet'),
            ],
          },
        },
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
