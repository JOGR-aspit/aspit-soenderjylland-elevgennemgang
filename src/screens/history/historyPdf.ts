// The PDF of a student's history (features/gdpr.md): everything the app
// holds about the student, in Danish, for the core to lay out.

import type {
  History,
  HistoryReview,
  PdfBlock,
  PdfDocument,
  PdfStyle,
} from '../../api';
import { COLOUR_NAMES } from '../../text/colours';
import { longDate } from '../../text/dates';
import {
  NOT_STARTED_ON_REVIEW_DATE,
  semesterTitle,
} from '../../text/semesters';
import { formerSinceText, startText } from '../../text/students';

const block = (style: PdfStyle, text: string): PdfBlock => ({ style, text });

/** The student, where the PDF is from, then every review newest first with
 * the date, the semester then, the colour as a word, the summary and the
 * action points. */
export function pdfDocument({ student, reviews, today }: History): PdfDocument {
  const details =
    student.archivedOn === null
      ? startText(student)
      : `${startText(student)} · ${formerSinceText(student.archivedOn)}`;
  const blocks = [
    block('title', student.name),
    block('text', details),
    block(
      'note',
      `Gemt den ${longDate(today)} fra Elevgennemgang, AspIT Sønderjylland.`,
    ),
  ];
  if (reviews.length === 0) {
    blocks.push(block('text', 'Eleven har ikke deltaget i nogen gennemgang'));
  }
  for (const review of reviews.toReversed()) {
    blocks.push(...reviewBlocks(review));
  }
  return { title: student.name, blocks };
}

function reviewBlocks({ heldOn, semester, entry }: HistoryReview): PdfBlock[] {
  const when = [
    longDate(heldOn),
    semester === null ? NOT_STARTED_ON_REVIEW_DATE : semesterTitle(semester),
  ];
  if (!entry) {
    return [
      block('heading', when.join(' · ')),
      block('text', 'Ingen vurdering i denne gennemgang'),
    ];
  }
  const colour = entry.colour ? COLOUR_NAMES[entry.colour] : 'Ingen farve';
  return [
    block('heading', [...when, colour].join(' · ')),
    ...(entry.summary ? [block('text', entry.summary)] : []),
    block('label', 'Handlinger'),
    ...(entry.actionPoints.length > 0
      ? entry.actionPoints.map((point) => block('point', point))
      : [block('text', 'Ingen handlinger')]),
  ];
}

/** For example "Elevgennemgang - Mads Bøgh - 2026-12-10.pdf". Characters
 * Windows does not allow in a file name are left out. */
export function pdfFileName(name: string, today: string): string {
  const safe = name
    .replace(/\p{Cc}/gu, '')
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return `Elevgennemgang - ${safe} - ${today}.pdf`;
}
