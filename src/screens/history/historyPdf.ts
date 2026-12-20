// The PDF of a student's history (features/gdpr.md): everything the app
// holds about the student, in Danish, for the core to lay out.

import type {
  ActionPoint,
  History,
  HistoryReview,
  PdfBlock,
  PdfDocument,
  PdfStyle,
  StaffMember,
} from '../../api';
import { SCALES } from '../../components/scales';
import { ratingText } from '../../text/colours';
import { longDate } from '../../text/dates';
import {
  NOT_STARTED_ON_REVIEW_DATE,
  semesterTitle,
} from '../../text/semesters';
import { focusText, staffNamesText } from '../../text/staff';
import { startedAndLeftText } from '../../text/students';
import { chosenStaff } from '../staff/chosenStaff';

const block = (style: PdfStyle, text: string): PdfBlock => ({ style, text });

/** The student and their Fokus, where the PDF is from, then every review
 * newest first with the date, the semester then, each scale's colour as a
 * word with its text, and the action points with their responsible staff,
 * by full name (FR-006). */
export function pdfDocument(
  { student, reviews, today }: History,
  staff: readonly StaffMember[],
): PdfDocument {
  const details = startedAndLeftText(student);
  const focus = chosenStaff(staff, student.focus);
  const blocks = [
    block('title', student.name),
    block('text', details),
    ...(focus.length > 0 ? [block('text', focusText(focus))] : []),
    block(
      'note',
      `Gemt den ${longDate(today)} fra Elevgennemgang, AspIT Sønderjylland.`,
    ),
  ];
  if (reviews.length === 0) {
    blocks.push(block('text', 'Eleven har ikke deltaget i nogen gennemgang'));
  }
  for (const review of reviews.toReversed()) {
    blocks.push(...reviewBlocks(review, staff));
  }
  return { title: student.name, blocks };
}

function reviewBlocks(
  { heldOn, semester, entry }: HistoryReview,
  staff: readonly StaffMember[],
): PdfBlock[] {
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
  return [
    block('heading', when.join(' · ')),
    ...SCALES.flatMap((scale) => {
      const { colour, text } = entry[scale];
      return [
        block('label', ratingText(scale, colour)),
        ...(text ? [block('text', text)] : []),
      ];
    }),
    block('label', 'Handlinger'),
    ...(entry.actionPoints.length > 0
      ? entry.actionPoints.map((point) =>
          block('point', pointText(point, chosenStaff(staff, point.staff))),
        )
      : [block('text', 'Ingen handlinger')]),
  ];
}

/** For example "Ring til mor (ansvarlige: Bo Ravn og Karen Søgaard)". */
function pointText(
  point: ActionPoint,
  responsible: readonly StaffMember[],
): string {
  if (responsible.length === 0) return point.text;
  const word = responsible.length === 1 ? 'ansvarlig' : 'ansvarlige';
  return `${point.text} (${word}: ${staffNamesText(responsible)})`;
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
