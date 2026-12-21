// TypeScript mirrors of the Rust core's command inputs, outputs and errors.
// Keep in step with src-tauri/src (see ARCHITECTURE.md, hand-written types).

export type Theme = 'light' | 'dark';

/** The error kinds of `AppError` in src-tauri/src/error.rs, plus `unexpected`
 * for anything that did not come from the core as a typed error. */
export type ErrorKind =
  | FileErrorKind
  | 'noFileOpen'
  | 'studentNotFound'
  | 'staffNotFound'
  | 'reviewClosed'
  | 'invalidEntry'
  /** Comes with the path of the copy (`ApiError.path`). */
  | 'backupNotDeleted';

/** The error kinds that opening or creating a file can give. */
export type FileErrorKind =
  | 'notFound'
  | 'notElevgennemgang'
  | 'newerVersion'
  | 'migrationFailed'
  | 'cannotWrite'
  | 'cannotOpen'
  | 'unexpected';

export interface DatabaseInfo {
  path: string;
  fileName: string;
  /** The backup made before the file was updated to this version of the
   * app failed; the file opened anyway. */
  backupProblem: BackupProblem | null;
}

/** Why a backup could not be made (src-tauri/src/storage/backups.rs). */
export type BackupFailure = 'cannotWrite' | 'failed';

/** A backup that could not be made. The work goes on without it. */
export interface BackupProblem {
  /** The backup folder, for whoever helps. */
  folder: string;
  reason: BackupFailure;
}

export type DatabaseStatus =
  | { status: 'none' }
  | ({ status: 'open' } & DatabaseInfo)
  | { status: 'failed'; path: string; error: ErrorKind };

/** How the core sends `DatabaseStatus`: the error as `{ kind }`, unchecked. */
export type DatabaseStatusFromCore =
  | Exclude<DatabaseStatus, { status: 'failed' }>
  | { status: 'failed'; path: string; error: unknown };

/** Text the person picking a file sees in the file dialog. */
export interface DialogText {
  title: string;
  /** The name of the files the dialog lists, in its file type list. */
  fileType: string;
}

export interface NewFileDialogText extends DialogText {
  /** The file name the dialog suggests. */
  defaultName: string;
}

/** The two semester starts in a year (src-tauri/src/domain/semester.rs). */
export type Term = 'january' | 'august';

export interface StartTerm {
  term: Term;
  year: number;
}

/** A student. Whether they are current is decided by the core; the
 * interface checks `current`, which also gives a former student's
 * `archivedOn` as a date (enforced by a lint rule, ARCHITECTURE.md). */
export type Student = {
  id: number;
  name: string;
  start: StartTerm;
  /** The semester today, calculated by the core; null before the start. */
  semester: number | null;
  /** The staff with Fokus on the student, by ID (features/staff.md). */
  focus: number[];
} & (
  | { current: true; archivedOn: null }
  | {
      current: false;
      /** The day the student became a former student, as YYYY-MM-DD. */
      archivedOn: string;
    }
);

/** What the form offers when a start term is chosen. */
export interface StartTermChoices {
  /** The term today is in: the default for a new student. */
  suggested: StartTerm;
  firstYear: number;
  lastYear: number;
}

export interface StudentList {
  /** Unsorted; the interface sorts names for display. */
  current: Student[];
  former: Student[];
  startTerms: StartTermChoices;
}

/** A new student, or the changes to one, as typed in the form. */
export interface StudentInput {
  name: string;
  start: StartTerm;
}

export type NameProblem = 'missing' | 'tooLong';

/** The result of saving the form. Only `saved` changed the file. */
export type SaveStudentResult =
  | { outcome: 'saved'; list: StudentList }
  | { outcome: 'invalidName'; problem: NameProblem; maxChars: number }
  /** Other students, current or former, have the same name; saving with
   * `allowSameName` saves anyway. */
  | { outcome: 'sameName'; others: Student[] };

/** A staff member (features/staff.md). */
export interface StaffMember {
  id: number;
  name: string;
  /** 2 to 4 letters, in capitals. */
  initials: string;
  /** The photo as a base64 JPEG, for a `data:` URL; null without one. */
  photo: string | null;
}

/** A new staff member, or the changes to one, as typed in the form. */
export interface StaffInput {
  name: string;
  initials: string;
}

export type InitialsProblem = 'missing' | 'invalid';

/** The result of saving the staff form. Only `saved` changed the file. */
export type SaveStaffResult =
  /** Unsorted; the interface sorts names for display. */
  | { outcome: 'saved'; staff: StaffMember[] }
  | { outcome: 'invalidName'; problem: NameProblem; maxChars: number }
  | {
      outcome: 'invalidInitials';
      problem: InitialsProblem;
      minLetters: number;
      maxLetters: number;
    }
  /** Another staff member has the initials, ignoring case. Unlike a
   * student's name, they cannot be saved anyway. */
  | { outcome: 'sameInitials'; other: StaffMember };

/** A student a staff member is tied to, as the deletion warning names
 * them. */
export interface TiedStudent {
  id: number;
  name: string;
}

/** An action point a staff member is responsible for. */
export interface TiedActionPoint {
  studentId: number;
  studentName: string;
  text: string;
}

/** What deleting a staff member takes away, worked out by the core
 * (FR-051). Unsorted; the interface sorts names for display. */
export interface StaffDeletionWarning {
  /** The current students they have Fokus on. */
  focus: TiedStudent[];
  /** YYYY-MM-DD: the latest review's date; null before the first. */
  latestHeldOn: string | null;
  /** Of current students, in the latest review. */
  latestActionPoints: TiedActionPoint[];
  /** In earlier reviews or of former students. */
  otherActionPoints: number;
  /** False for a plain question: no Fokus and no action points. */
  tiesAnyone: boolean;
}

/** The result of choosing a picture for a staff member. Only `saved`
 * changed the file. */
export type SetPhotoResult =
  | { outcome: 'saved'; staff: StaffMember[] }
  /** Not a JPEG or PNG the core can read, or too large; the staff member
   * keeps the photo they had. */
  | { outcome: 'unusable'; maxMegabytes: number };

/** A student's colour on a scale in a review: Grøn, Gul or Rød. */
export type Colour = 'green' | 'yellow' | 'red';

/** What a student is rated on (features/trivsel-and-parathed.md): Trivsel,
 * how they are doing, and Parathed, how ready they are for their next
 * step. */
export type Scale = 'wellbeing' | 'readiness';

/** One value for each scale. */
export type ByScale<T> = Record<Scale, T>;

/** A student's colour on each scale; null without one. */
export type Colours = ByScale<Colour | null>;

/** A student's rating on one scale: a colour and a text. */
export interface Rating {
  colour: Colour | null;
  text: string;
}

/** One action point of an entry, something the staff agreed to do. */
export interface ActionPoint {
  text: string;
  /** The staff responsible for it, by ID (features/staff.md). */
  staff: number[];
}

/** One student's entry in one review, as typed or as stored. */
export interface Entry extends ByScale<Rating> {
  /** In the order typed. The core leaves out empty ones. */
  actionPoints: ActionPoint[];
}

/** A student's entry from an earlier review, with that review's date. */
export interface PreviousEntry extends Entry {
  /** YYYY-MM-DD. */
  heldOn: string;
}

/** A participant as the review's student list shows them. */
export interface ReviewStudent {
  id: number;
  name: string;
  /** The semester on the review date, calculated by the core; null if the
   * student's start term was changed to after it. */
  semester: number | null;
  colours: Colours;
  /** The entry has content but no Trivsel colour ("Mangler trivsel"). */
  lacksWellbeing: boolean;
  /** The student counts as done in the review, decided by the core; the
   * screen opens at the first student who does not. */
  rated: boolean;
}

export interface Progress {
  /** Students with a Trivsel colour. */
  coloured: number;
  total: number;
  /** Every student has a Trivsel colour: the review is done, whatever
   * their Parathed. Never true for a review without students. */
  complete: boolean;
}

/** The latest review: what its student list and header show. */
export interface Review {
  id: number;
  /** YYYY-MM-DD. */
  heldOn: string;
  /** The earliest date the review can be moved to: the date of the review
   * before it, if any. */
  earliestDate: string | null;
  /** Unsorted; the interface sorts names for display. */
  students: ReviewStudent[];
  progress: Progress;
}

/** The colours of one of a student's vurderinger, with both scales; a
 * strip shows one of them. */
export interface Swatch {
  /** YYYY-MM-DD: the vurdering's date. */
  heldOn: string;
  /** null on a scale without a colour. */
  colours: Colours;
}

/** The places of a strip, oldest first: null for a blank place, which comes
 * before the swatches of a student with few vurderinger. */
export type Strip = (Swatch | null)[];

export interface StudentEntries {
  studentId: number;
  /** This review's entry, if one has been made. */
  entry: Entry | null;
  previous: PreviousEntry | null;
  /** The student's colours in their most recent vurderinger before this
   * review; this review's colours are the ones being chosen. */
  strip: Strip;
  /** The staff with Fokus on the student now, by ID; the screen keeps its
   * own copy as it is changed. */
  focus: number[];
}

export interface LatestReview {
  review: Review;
  /** One per participant. */
  entries: StudentEntries[];
}

/** The longest texts an entry can have, in characters. */
export interface EntryLimits {
  /** For the text of each rating. */
  textMaxChars: number;
  actionPointMaxChars: number;
}

/** Everything the review screen needs when it opens. */
export interface ReviewPage {
  /** YYYY-MM-DD: the default date of a new review and the latest date any
   * review can have. */
  today: string;
  /** null before the first review. */
  latest: LatestReview | null;
  /** The earliest date a new review can have, YYYY-MM-DD: the latest
   * review's date; null before the first review. */
  earliestStartDate: string | null;
  /** A review started today would have students. */
  canStart: boolean;
  limits: EntryLimits;
}

export type DateProblem = 'afterToday' | 'beforeEarlier' | 'noStudents';

interface InvalidDate {
  outcome: 'invalidDate';
  problem: DateProblem;
  /** The earliest date allowed, YYYY-MM-DD, if any. */
  earliest: string | null;
}

/** The result of starting a review. Only `started` changed the file. */
export type StartReviewResult =
  { outcome: 'started'; page: ReviewPage } | InvalidDate;

/** The result of changing the latest review's date. Only `changed` changed
 * the file. */
export type ChangeDateResult =
  { outcome: 'changed'; review: Review } | InvalidDate;

/** A student's colour got worse, decided by the core (FR-022). */
export interface ColourDrop {
  from: Colour;
  to: Colour;
}

/** A current student as the overview shows them. */
export interface OverviewStudent {
  id: number;
  name: string;
  /** The semester today; null before the student starts. */
  semester: number | null;
  /** Their own most recent vurderinger, newest last. */
  strip: Strip;
  /** YYYY-MM-DD: the date of their latest vurdering; null without one. */
  latestOn: string | null;
  /** On each scale on its own. */
  dropped: ByScale<ColourDrop | null>;
}

export interface Overview {
  /** The current students, unsorted; the interface sorts names for
   * display. */
  students: OverviewStudent[];
  /** There are former students, whose histories open from Elever. */
  anyFormer: boolean;
}

/** A review the student took part in. */
export interface HistoryReview {
  reviewId: number;
  /** YYYY-MM-DD. */
  heldOn: string;
  /** The semester on the review date, calculated by the core; null if the
   * student's start term was changed to after it. */
  semester: number | null;
  /** null when the student had no entry in the review. */
  entry: Entry | null;
}

export interface History {
  /** With their semester today; current or former. */
  student: Student;
  /** Oldest first. */
  reviews: HistoryReview[];
  /** YYYY-MM-DD: the day it was read, which a PDF of it is dated. */
  today: string;
}

/** How a paragraph of a PDF looks (src-tauri/src/storage/pdf.rs). */
export type PdfStyle =
  'title' | 'heading' | 'label' | 'text' | 'point' | 'note';

/** A paragraph of a PDF. Line breaks in the text are kept. */
export interface PdfBlock {
  style: PdfStyle;
  text: string;
}

/** The text of a PDF, which the core lays out on pages. */
export interface PdfDocument {
  /** The title in the PDF's properties. */
  title: string;
  /** In reading order. */
  blocks: PdfBlock[];
}

/** A student with action points in the review. */
export interface StudentActionPoints {
  id: number;
  name: string;
  /** The semester on the review date, calculated by the core; null if the
   * student's start term was changed to after it. */
  semester: number | null;
  colours: Colours;
  /** In the order they were typed. */
  actionPoints: ActionPoint[];
}

/** The action points from the latest review, also one in progress. */
export interface ActionPointList {
  reviewId: number;
  /** YYYY-MM-DD. */
  heldOn: string;
  /** Only the students with action points, current or former, unsorted;
   * the interface sorts names for display. */
  students: StudentActionPoints[];
}
