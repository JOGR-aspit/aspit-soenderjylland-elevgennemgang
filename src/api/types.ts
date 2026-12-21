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
  | 'entryClosed'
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
  /** In current students' latest vurderinger. */
  latestActionPoints: TiedActionPoint[];
  /** In older vurderinger or of former students. */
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

/** One student's vurdering, as typed or as stored. */
export interface Entry extends ByScale<Rating> {
  /** In the order typed. The core leaves out empty ones. */
  actionPoints: ActionPoint[];
}

/** One of a student's vurderinger, with its date. */
export interface DatedEntry extends Entry {
  /** YYYY-MM-DD. */
  heldOn: string;
}

/** A student as the review screen's student list shows them. */
export interface ReviewStudent {
  id: number;
  name: string;
  /** The semester today, calculated by the core. */
  semester: number;
  /** The colours of their vurdering dated today; null without one. */
  colours: Colours;
  /** Their vurdering dated today has no Trivsel colour ("Mangler
   * trivsel"). */
  lacksWellbeing: boolean;
  /** They have a Trivsel colour today, decided by the core; the screen
   * opens at the first student who does not. */
  rated: boolean;
  /** "Start ny vurdering" is offered: they have no vurdering dated today. */
  canStart: boolean;
}

export interface Progress {
  /** Students with a Trivsel colour today. */
  coloured: number;
  total: number;
  /** Every student has a Trivsel colour today, whatever their Parathed.
   * Never true without students. */
  complete: boolean;
}

/** The review screen's student list and how far today has come. */
export interface ReviewList {
  /** Every current student who has started, unsorted; the interface sorts
   * names for display. */
  students: ReviewStudent[];
  progress: Progress;
}

/** The answer to a save of a student's vurdering. */
export interface SaveAnswer {
  list: ReviewList;
  /** The vurdering is in the file after the save: false once everything in
   * it was cleared, or while nothing is typed in a new one. */
  stored: boolean;
}

/** The colours of one of a student's vurderinger, with both scales; a
 * colour graph shows one of them. */
export interface Swatch {
  /** YYYY-MM-DD: the vurdering's date. */
  heldOn: string;
  /** null on a scale without a colour. */
  colours: Colours;
}

/** The days a colour graph's time axis covers, both included, decided by
 * the core (features/colour-graph.md). */
export interface Period {
  /** YYYY-MM-DD. */
  start: string;
  /** YYYY-MM-DD. */
  end: string;
}

/** What the review screen shows for one student besides the editor. */
export interface StudentEntries {
  studentId: number;
  /** Their latest vurdering: shown without the editor, and beside a new
   * vurdering in it. */
  latest: DatedEntry | null;
  /** The vurdering before the latest, beside the latest in the editor. */
  previous: DatedEntry | null;
  /** Their vurderinger in the page's period, oldest first: the points of
   * their colour graphs, to which the screen adds the vurdering in the
   * editor. */
  swatches: Swatch[];
  /** The staff with Fokus on the student now, by ID; the screen keeps its
   * own copy as it is changed. */
  focus: number[];
}

/** The longest texts an entry can have, in characters. */
export interface EntryLimits {
  /** For the text of each rating. */
  textMaxChars: number;
  actionPointMaxChars: number;
}

/** Everything the review screen needs when it opens. */
export interface ReviewPage {
  /** YYYY-MM-DD: the date the screen was read on, which a new vurdering
   * gets and the list's colours and progress are for. */
  today: string;
  list: ReviewList;
  /** One per student in the list, in its order. */
  entries: StudentEntries[];
  /** The last 12 months up to `today`, the period of every student's
   * colour graphs. */
  period: Period;
  limits: EntryLimits;
}

/** Why a vurdering cannot have a date. */
export type DateProblem = 'afterToday' | 'notAfterPrevious';

/** The result of moving a student's latest vurdering to another date. Only
 * `changed` changed the file. */
export type ChangeDateResult =
  | {
      outcome: 'changed';
      list: ReviewList;
      /** What the screen shows for the student now. */
      entries: StudentEntries;
    }
  | {
      outcome: 'invalidDate';
      problem: DateProblem;
      /** YYYY-MM-DD: the date of the student's vurdering before it. */
      previous: string | null;
    };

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
  /** Their vurderinger in the overview's period, oldest first. */
  swatches: Swatch[];
  /** YYYY-MM-DD: the date of their latest vurdering, also before the
   * period; null without one. */
  latestOn: string | null;
  /** On each scale on its own. */
  dropped: ByScale<ColourDrop | null>;
  /** The staff with Fokus on the student, by ID, unsorted
   * (features/overview-fokus-and-action-points.md). */
  focus: number[];
  /** The action points of their latest vurdering, whatever its date, in
   * the order typed; none without one. */
  actionPoints: ActionPoint[];
}

export interface Overview {
  /** The current students, unsorted; the interface sorts names for
   * display. */
  students: OverviewStudent[];
  /** The last 12 months, the same for every student. */
  period: Period;
  /** There are former students, whose histories open from Elever. */
  anyFormer: boolean;
}

/** One of the student's vurderinger, with its date. */
export interface HistoryEntry extends Entry {
  id: number;
  /** YYYY-MM-DD. */
  heldOn: string;
  /** The semester on the vurdering's date, calculated by the core; null if
   * the student's start term was changed to after it. */
  semester: number | null;
}

export interface History {
  /** With their semester today; current or former. */
  student: Student;
  /** Oldest first. */
  entries: HistoryEntry[];
  /** The period of the colour graphs, which holds every vurdering: from
   * the first, or a year before the end if that is earlier, to today, or
   * to a former student's last day. */
  period: Period;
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

/** A current student whose latest vurdering has action points. */
export interface StudentActionPoints {
  id: number;
  name: string;
  /** The semester today, calculated by the core; null if the student's
   * start term was changed to after today. */
  semester: number | null;
  /** YYYY-MM-DD: the date of the vurdering the action points are from. */
  heldOn: string;
  colours: Colours;
  /** In the order they were typed. */
  actionPoints: ActionPoint[];
}

/** The action points of each current student's latest vurdering, also one
 * being written. */
export interface ActionPointList {
  /** Only the current students whose latest vurdering has action points,
   * unsorted; the interface sorts names for display. */
  students: StudentActionPoints[];
}
