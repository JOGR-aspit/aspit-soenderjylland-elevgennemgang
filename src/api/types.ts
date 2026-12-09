// TypeScript mirrors of the Rust core's command inputs, outputs and errors.
// Keep in step with src-tauri/src (see ARCHITECTURE.md, hand-written types).

export type Theme = 'light' | 'dark';

/** The error kinds of `AppError` in src-tauri/src/error.rs, plus `unexpected`
 * for anything that did not come from the core as a typed error. */
export type ErrorKind = FileErrorKind | 'noFileOpen' | 'studentNotFound';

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

export interface Student {
  id: number;
  name: string;
  start: StartTerm;
  /** The semester today, calculated by the core; null before the start. */
  semester: number | null;
  /** The day the student became a former student, as YYYY-MM-DD. */
  archivedOn: string | null;
  /** Decided by the core: current students are listed by semester. */
  current: boolean;
}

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
